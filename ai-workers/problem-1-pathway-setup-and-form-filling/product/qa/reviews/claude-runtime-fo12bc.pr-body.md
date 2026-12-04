<!-- The draft PR's title and body for branch claude/runtime-fo12bc (FO-12b + FO-12c, R1.36), kept here because GitHub GraphQL is refused from cloud sessions (403): the PR opener bot opens it from this file. -->

Title: runtime: R1.36 — FO-12b lead follow-up recipes + going cold, FO-12c Message many (migration: platform-automation)

migration: `20261204120000_platform-automation__fo12c_bulk_send` (two new, empty tables `auto_bulk_send`, `auto_bulk_recipient` and three enums; additive; its own slot after main's newest 20261204060000).

**What and why.** Item R1.36 ("Automatic follow-ups and Message many"), backlog rows FO-12b and FO-12c in one PR (plan move 2: they touch disjoint files; plan-even-108 lane 4). PF-20 (merged) gave the automation engine; nothing used it yet, and the front office had no way to send one message to many leads. This PR adds the four lead recipes on that engine with the going-cold mark (FO-12b) and Message many from the leads list (FO-12c). API only: the screens lane (PF-20s + FO-12s) stacks on it; the API contract below is the one to keep.

**What changes**
* FO-12b, `api/src/front-office/automation/recipes/`:
  * The four Sample recipes (`library.ts`): new-lead thanks email (on from the start; one SERVICE step at once), no-show recovery, going-cold follow-up (three MARKETING steps at 0, 3 and 7 days), post-consult follow-up (the last three off by default). Settings `front_office.going_cold_open_days` (Sample 7) and `front_office.marketing_frequency` (Sample 1 per 7 days).
  * Starts (`service.ts` `onEvent`, fed by `poll.ts` from module_event on bypass use `front-office.automation.poll`): a web-form lead, open, not a possible match → the thanks email, once per lead; `booking.no_show` / `booking.completed` → no-show / post-consult, once per booking, the run hanging on the prospect, else the person's open lead, else the booking.
  * Ends: a booking ends the person's follow-ups ("booked"; not the thanks email); a lead closed or engaged ends that lead's runs only; a prospect won or lost ends its runs; an unsubscribe ends the run at its next marketing step (the engine). Each end and each skipped step is on the lead's or prospect's timeline.
  * Going cold (`going-cold.ts`, AG-2-39): an open lead or an active-stage prospect with no activity (arrival, call, stage move, booking) for N open days of the firm's calendar shows the mark from that minute; an automatic message never resets it. The scan (every 150 polls) starts the follow-up once per mark while it is on.
  * Quiet (`quiet.ts`): a person an import made who has no lead is never enrolled.
  * Routes under `/api/front-office/automation`: `GET recipes`, `POST recipes/:key/on|off`, `PATCH recipes/:key/steps/:position` (key `agent/template:configure`); `GET leads/:id`, `GET prospects/:id` (the mark and "Enrolled in", key `agent/prospect:show`); `POST leads/:id/follow-up`, `POST prospects/:id/follow-up` with `{ recipeKey }` (Add to follow-up, key `agent/prospect:sequence`; 409 with a code and plain words: `NOT_OPEN`, `RECIPE_OFF`, `ALREADY_RUNNING`, `QUIET`, `NO_USABLE_CHANNEL`).
  * PF-20 engine additions (`platform/automation/engine.ts`): `endRuns(tx, firmId, runIds, reason)` and `editStep(firmId, key, position, patch, by)` (subject, body, delay, mode; one `automation.step.edited` line).
* FO-12c, `api/src/front-office/automation/bulk/`, routes under `/api/front-office/message-many` (key `agent/communication:bulk-send`, Owner, Admin, Case Manager):
  * `POST preview` `{ listKind: "fo.sales.leads", filter, channel, templateKey, subject, body }` → who gets it and who is skipped by name and reason, and the line "Will send to N, skipped M: no consent a, opted out b, …"; reads only.
  * `POST` (the same plus `previewKey` and `requestId`, a uuid made once per click) → 202 `{ id, state, recipientCount, skippedCount, batches, repeated }`; the same `requestId` again answers the first send. Batches of 100 run as jobs (`front_office.message_many`), each its own transaction; each person is checked again at send time.
  * `GET` (the sender's sends), `GET :id` (totals and each person), `POST :id/cancel` (queued people are not sent; sent ones stay sent).
  * Eligibility in rule 5's order: no consent → withdrawn or opted out → quiet → no usable address → over the frequency limit (counted under a lock per person, so two sends at once count each other). A trial firm → 403 `TRIAL` with the reason; a firm back in trial before a batch → the send stops, CANCELLED with the reason. WhatsApp → 409 `WHATSAPP_NOT_CONNECTED` until a provider exists (none yet). Merge fields `{{ first_name }}`, `{{ full_name }}`, `{{ firm_name }}` (another → 422 `UNKNOWN_FIELD`); a filled-in message is cut to MessagePort's limits.
  * One timeline line on the person's lead for each person sent or skipped; events `bulk-send.started` and `bulk-send.completed` (`ports/events/bulk-send.ts`).
* `features/front-office-automation.ts` wires both; `front-office/sales/timeline.ts` reads the automation lines of runs that hang on the lead or prospect.

**Plan** (as built): schema + migration → engine additions → recipes library, quiet, going cold → recipes service, poller, routes → Message many audience, service, routes, events → wiring → tests → reviewer and breaker → fixes with fail tests → round 2.

**Done when**
* FO-12b, part 1 of 2: "the card's tests (AG-2-31 §11, AG-2-39, AG-2-56) each with a pass and a fail, on the fake clock": `tests/check_fo12b_recipes.ts`, 54/0, on `FakeClock`, for the parts built here. Card test lines still open (part 2, see "Left for later"): AG-2-56's "Call now" task and reply reminder, the reply end, the WhatsApp fallback reason, the missing firm detail, and the two going-cold resets that wait for reply and call events.
* FO-12c: "people without consent are skipped and counted; the frequency limit holds across two sends; a trial firm → refused with the reason; a 2,000-person send finishes in batches without blocking requests; every send on each person's timeline", each with a pass and a fail: `tests/check_fo12c_bulk.ts`, 39/0 (lines C, F, T, L, Y).

Stop after 3 tries on the same test, then ask the tech lead.

Mutation: the consent answer ignored (`d.allowed || d.reason === "NO_CONSENT"`) -> check_fo12c_bulk fails "FO-12c C fail (AG-2-91 §11 \"no consent\")" and 4 more (22/5, exit 1)
Mutation: the frequency limit off by one (`>= limit.messages` → `>`) -> check_fo12c_bulk fails "FO-12c F fail (AG-2-91 rule 6, §11)" (25/2, exit 1)
Mutation: the trial refusal removed -> check_fo12c_bulk fails "FO-12c T fail (map row 48, AG-2-90 §11 \"a trial firm\")" (26/1, exit 1)
Mutation: the new-lead "once per lead" check removed -> check_fo12b_recipes fails "FO-12b N fail (AG-2-56 §11 \"delivered twice\")" (39/1, exit 1)
Mutation: the going-cold "once per mark" check removed -> check_fo12b_recipes fails "FO-12b G fail (AG-2-39 \"the recipe starts once per mark\")" (40/1, exit 1; the line was added after the first run of this mutation passed)
Mutation: the per-person lock before the frequency count removed -> check_fo12c_bulk fails "FO-12c F fail (review finding 3)" (31/1, exit 1)
Mutation: the send's 120 s transaction time removed -> check_fo12c_bulk fails "FO-12c L pass (review finding 5)" (31/1, exit 1)
Mutation: the poller's retry removed -> check_fo12b_recipes fails "FO-12b P fail (review finding 6)" and 1 more (exit 1)
Mutation: the timeline's automation lines removed -> check_fo12b_recipes fails "FO-12b E pass (AG-2-31 §9, review finding 7)" (48/1, exit 1)
Mutation: once per booking counted from the booking's end, not its start -> check_fo12b_recipes fails "FO-12b B fail (review round 2, finding 13)" (51/1, exit 1)
Mutation: the "began before the event" bound on ends removed -> check_fo12b_recipes fails "FO-12b E fail (fresh review, finding 1)" and 1 more (52/2, exit 1)
Mutation: merged names not cleaned to one line -> check_fo12c_bulk fails "FO-12c L pass (fresh review, finding 2)" (38/1, exit 1)

**Reviews**
* Round 1 on ed59961d3 (reviewer + screen-breaker; `product/screens/R1.36-FO-12bc/review.md`, `break-report.md`): reviewer Changes, 7 Important; breaker Changes, 4 Major (two the same as review 3 and 5), 6 minor. All Important and Major fixed in bea60a146 and 7c7dd5cd9, each with a fail test (lines named "review finding n" / "break Mn" / "break mn"): 1 an unusable stored email is "no usable channel", never a scan-wide rollback; 2 a booking with no prospect hangs on the person's open lead; 3 the frequency count under a per-person lock; 4 `requestId` (one send per click; unique key + the first send's answer); 5 the send's transaction holds a 5,000-person list; 6 the poller retries a failed event (5 tries) instead of passing it; 7 automation lines on the timeline; M1 long names never stall a batch; M4 once per booking. Also fixed: nit 8 (unknown view 422), m6 (a firm back in trial stops a send), m8 (hidden characters refused).
* The `requestId` early check, removed alone, still passes: the unique key and its catch are the guard that holds (mutation f4, exit 0); said here, not hidden.
* Round 2 (reviewer, diff ed59961d3..7c7dd5cd9): **Block**, 3 Important, all new in the round-2 diff: 12 the nit-8 comment hid the `source` filter (Message many could not filter by source); 13 once per booking counted from the booking's end, but attendance can be answered once it started; 14 the subject cut in code points vs UTF-16 units. Fixed in 0de5e15a8 and 4f3d9f318 with fail tests; 14 does not reproduce at the pinned zod 4.6.7 (`max(200)` counts code points: a 201-unit, 200-code-point string passes; probe), the cut now counts units (the stricter bound) and its mutation passes for that reason.
* Fresh reviewer (REVIEW.md §6, whole head 4f3d9f318): **Changes**, 2 Important, 3 Nit, 1 Pre-existing (`product/screens/R1.36-FO-12bc/review-fresh.md`); it confirmed the zod note and round 2's fixes. Fixed in 9c13c797c with fail tests: 1 a replayed `booking.scheduled` (the poller re-reads a day) ended runs that began after it: every end now takes the event's time and ends only runs that began before it; 2 a name holding U+2028 or a C1 character (the web form keeps them) stalled the batch on MessagePort's one-line subject: merged values are cleaned to one plain line. Nit 3 (comment) fixed; nit 4 the FO-12b Done when line now says part 1 of 2 with the open test lines; nit 5 and the pre-existing cursor gap are Questions 6 and 7.
* **Head 9c13c797c is not reviewed yet.** A further round needs the Lead's `Lead allows round 3:` line (or another fresh reviewer's whole-head review); the diff to read is 4f3d9f318..9c13c797c (two fixes, two tests).

**Hand-over (builder session at 86% context, 4 Dec):** state: draft, code head 9c13c797c; review round 3 Changes with Important 15 open (an end compares its event time with the run's processing-time start, so an end read late, e.g. on restart catch-up, never ends a run started from an earlier event). Lead 19 allowed round 4, only to close Important 15. Plan: an event-driven start is stamped with its starting event's time (enrol takes the event's `occurredAt` as the run's start), ends compare event time with event time, once-per-booking re-checked, and the reviewer's probe (no-show at t-2 min, booking at t-1 min, both read at t → the run must end "booked") added as a fail test; then a diff-only round 4. If this session stops before that, the next builder starts from this line and `product/screens/R1.36-FO-12bc/review.md` "Round 3".

**Checks** (each exit 0 unless said; `run-suites.sh --changed` chose every suite (a shared file), so only the touched files' suites ran here, the PR's check runs the rest): `check_fo12b_recipes.ts` 54/0 · `check_fo12c_bulk.ts` 39/0 · `check_pf20_engine.ts` 62/0 · `check_bypass_uses.ts` 52/0 · `check_ports_events.ts` 31/0 · `check_pf12_walls.ts` 110/0 · `check_fo2p3_prospects.ts` 44/0 · `migration-slots.py check` PASS · the migration applied on a fresh database with every earlier one, `prisma migrate diff` to the schema empty, `rollback.sql` applies · `graph.mjs --check` exit 0 · `count-any.mjs`: 413 = base · `module-cards.py pr` PASS (`tree` fails only on main's own `PF-121.md`) · `tsc -p prototype` only main's `check_p2_guard.ts` errors · eslint clean on the changed files except main's own `engine.ts:35` no-control-regex.
* `check_pf28_inputs.ts` on an isolated copy (:4487, started and stopped in the same command): exit 1, 29/51. Its static half passes (every new body and query reaches a strict zod parse). The failing probes are other modules' routes (11 answer 401, the public signup routes 500); none of the nine new routes is among them. Not re-run on main here, so "not from this change" rests on that evidence; the PR's check runs it.
* Not run: the api-only `tsc -p api/tsconfig.json` (out of memory in this container; CI's typecheck job is the evidence).

**On the demo:** no screen yet (PF-20s + FO-12s stack on this). At :4400 API calls only, as the Sample Owner: `GET /api/front-office/automation/recipes`; `POST /api/front-office/message-many/preview` with `{"listKind":"fo.sales.leads","channel":"EMAIL","templateKey":"fo.message_many","subject":"News","body":"Hello {{ first_name }}"}`.

**Contract for the stacked screens lane (keep stable once reviewed):** the routes, bodies and answers listed above; problem codes `TRIAL`, `WHATSAPP_NOT_CONNECTED`, `PREVIEW_AGAIN`, `UNKNOWN_FIELD`, `TOO_MANY`, `REQUEST_REUSED`, `NOT_SENDING`, `NOT_OPEN`, `RECIPE_OFF`, `ALREADY_RUNNING`, `QUIET`, `NO_USABLE_CHANNEL`.

**Cost:** US$0. **Context share:** this session ~60%.

Duplicate check: done by Lead 17 (lane brief: "dup check done by Lead 17"); this lane also searched main's code for an existing Message many, going-cold mark or lead recipe: none.

Docs read: none (no new library API: NestJS, Prisma, zod and PostgreSQL's pg_advisory_xact_lock are already used in this code base).

No `Completes:` line: R1.36's screens (PF-20s + FO-12s) are still to come. No `qa/built/` file: no capability is usable by screens yet.

Card: `front-office/MODULE.rows/FO-12b.md`, `FO-12c.md` and `platform/MODULE.rows/FO-12b.md` add the entry points, tables and tests (P-712); no frozen line touched.

**Left for later (stated, not built):** AG-2-56's "Call now" task and the reply reminder (FO-12b part 2); ends on a reply or a logged call (no `message.received` / `call.logged` events yet); every step by email (no preferred channel or approved WhatsApp templates yet); clients' lists for Message many (not known yet); opens and replies (not tracked yet).

**Questions** (for the tech lead; recommendation first):
1. Marking a recipient SENT when the message is handed to the outbox (not when the provider confirms). Recommendation: keep, labelled Unconfirmed; the delivery state lives in msg_outbox.
2. A backlog row for each part left for later above. Recommendation: one FO-12b part 2 row (Call now, reply reminder, reply and call ends once the events exist) and one row for opens/replies.
3. The going-cold scan enrols a whole firm in one 60 s transaction. Recommendation: fine for Sample sizes; batch it before a big firm switches the follow-up on.
4. Two people sharing one email address both get a Message many send (break m5); the preview key can be computed by a client and a lead arriving between preview and click is sent unseen (m7); a recipe step accepts an unknown merge field and sends it unfilled (m10); the step-edit audit line keeps no old or new wording (review nit 9). Recommendation: one small follow-up row for these four.
5. The permission key for the going-cold number (`agent/firm-capability:manage`) and the quiet definition (imported with no lead) are Unconfirmed. Recommendation: confirm both with the founder in one batch.
6. A possible-match lead gets no thanks email; AG-2-56 rule 6 refuses only a possible match to an existing client (fresh review nit 5). Recommendation: tell apart a match to a client once the case side says who is a client; until then the stricter rule stays.
7. Pre-existing, platform-wide: the outbox pollers read module_event by sequence number, so an event whose transaction commits after a higher-numbered one was read is never read (fresh review). The booking agreement poller covers it with a catch-up scan; this one has none. Recommendation: one platform row for a shared catch-up.
8. The preview key should carry the previewed people, so a lead arriving between preview and click is not sent unseen (part of Question 4); and on first deploy the one-day replay sends the thanks email late to web-form leads up to 24 h old. Recommendation: start the cursor at "now" on the very first deploy (one line), in the follow-up row.
9. A payment hold cancels a running Message many send (any status other than ACTIVE), rather than pausing it; the 5,000-person preview takes about 11 s (one consent check per person). Recommendation: cancel is the safe default; a row for a batched consent read.

Unconfirmed: no counsel.

**Explainer**
What changed: firms get four automatic lead follow-ups (a thanks email for web-form leads, no-show recovery, a going-cold follow-up, a post-consult follow-up) and a "going cold" mark on quiet leads; and staff can send one message to many leads at once, only to people who agreed to marketing and not more often than the firm's limit.
Why: R1.36 needs follow-ups to happen without someone remembering to send them, and bulk messages to respect consent and frequency.
What could break: nothing existing changes behaviour except the lead and prospect timeline, which now also shows automatic follow-up lines; the new thanks email is on by default for web-form leads.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQoAQQ3EPnvHBmmbyM
