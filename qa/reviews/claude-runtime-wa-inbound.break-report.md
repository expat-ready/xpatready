# Break report: FO-11 part (d) + STOP of (e), WhatsApp inbound webhook (L-11i)

Branch `claude/runtime-wa-inbound` at `d93f32f41918c68b2e271933d9c4d815422a9e83`. Breaker pass through the API and the database, 7 Dec.
Harness: built from `tests/check_fo11_whatsapp_inbound.ts`. A scratch database `xr_studio_brkwa_scratch_<pid>` on 127.0.0.1:54329 with every migration and the Sample seed, dropped at the end. `WhatsAppHook` was called directly, and a small Nest app was run with the raw-body mount, PF-4's guard and PF-12's interceptor. Never :4400. No network. The harness was deleted from the tree afterwards; a copy is kept outside the repository. The suite itself passes: 36/0.

## What broke

**M1 (Major): a message that lands unmatched can never be erased, exported or relinked.**
Steps: send a text from a number that two of the firm's people share, or from a number no person has yet. As the table owner, run `update fo_wa_message set body='Erased.' where person_id is null`.
Expected: the claimed erasure can reach a person's own words, as it can on every other front-office message table.
Actual: `ERROR: fo_wa_message: written once, never changed or removed (UPDATE refused)`. The trigger only allows the change when `OLD.person_id IS NOT NULL` (migration.sql:68). The eraser only updates `person_id = ANY($2)` (eraser.ts:63), and its remaining-count check misses these rows too (eraser.ts:102). The person export only reads `personId: ids` (person-export/services.ts). `person_id` can never be set later because the table is insert-only. So after the two duplicate records are merged, or once the person's phone is added, the earlier messages stay orphaned: the person's words and number are kept for good, with no erasure or access path. In the run, 5 of the rows were unmatched.

**M2 (Major): one item the schema refuses refuses the whole signed delivery, for every firm in it.**
Steps: send a signed envelope with two changes. The first is on firm B's number with a normal text. The second is on firm A's number with a text of 4097 or more characters.
Expected: the valid parts are stored and the odd item is skipped (answered 2xx), since the signature already proves Meta sent it.
Actual: `422 … entry.0.changes.1.value.messages.0.text.body: at most 4096 characters`, and firm B's message is not stored (count 0). Meta retries the same bytes, which fail the same way every time, until it gives up, so every message and status in that delivery is lost. `Words = z.string().max(4096)` (webhook.ts:62) and the DB check `char_length(body) BETWEEN 1 AND 4096` (migration.sql:44) apply the Cloud API's limit for messages we send to messages people send us. A person typing in the WhatsApp app can send far longer text (Unconfirmed: Meta's pages are not reachable from here). Other items do the same: a numeric `timestamp` gives 422 "must be text", and `errors[].code` as an object gives 422.

**M3 (Minor; Major if Meta passes U+0000 on): a NUL in a body answers 500 for good and takes the other messages in its change with it.**
Steps: send a signed change with `messages: ["fine message", "hello\u0000there"]`.
Actual: 500 `PrismaClientKnownRequestError 22021 invalid byte sequence for encoding "UTF8": 0x00`. "fine message" is rolled back (count 0). Over HTTP it answers 500. A Meta retry hits the same error every time. Zod allows `\u0000` (webhook.ts:62), and PostgreSQL text does not.

**m4 (Minor): the handshake answers 500 instead of 403, and that tells a caller the verify token's length.**
Steps: `GET /api/hooks/whatsapp?hub.mode=subscribe&hub.verify_token=<non-ASCII text the same length as the token>&hub.challenge=1`.
Expected: 403.
Actual: HTTP 500 (`RangeError: Input buffers must have the same byte length`). A token of any other length gets 403. `given.length === expected.length` compares UTF-16 lengths and then passes byte buffers to `timingSafeEqual` (webhook.ts:114). Trying lengths one by one finds the token's length.

**m5 (Minor): the signature is checked on the UTF-8-decoded text, not on the exact raw bytes.**
Steps: take a body containing the bytes `FF FE` and sign it. Send the same body with `C0 80` in their place, with the first signature.
Expected: 400.
Actual: 200, and a message is stored. `raw.toString("utf8")` turns both byte pairs into U+FFFD before the HMAC (webhook.ts:122, 52). An attacker can only exploit this with a body Meta has signed that contains invalid UTF-8, which is unlikely. It still breaks the PR's claim "HMAC over the exact raw body". Using `createHmac(...).update(rawBuffer)` would avoid it.

**m6 (Minor): with a long wamid, the "delivered" and "read" events of one message are treated as the same event.**
Steps: create a SENT outbox row `whatsapp:<199 characters>`. Send "delivered" for it, then "read".
Actual: delivered is `applied` and read is `repeated`, so only the DELIVERED event is kept. `${wamid}:${status}`.slice(0, 200) (statuses.ts:260) cuts the status off, although the schema accepts wamids up to 200 characters (webhook.ts:61). Real wamids are about 60 characters, so the risk is low.

**m7 (Minor, Unconfirmed: Meta's pages not reachable): the sender id may not be the number we send to.**
`fromE164 = "+" + m.from` (webhook.ts:136) treats Meta's `wa_id` as the phone number. For some countries (for example, older Mexican `521…` ids against `+52…`) these differ. The person then goes unmatched, and STOP suppresses an address the send never uses, so sends may continue after STOP. This needs the row's check on a Meta test number on the Mac.

## What held
* Signature: no header, a wrong secret, a changed body, `sha256=`, an empty header, two header values, or a parsed object body (no raw mount) all give 400 and store nothing. Upper-case hex, `SHA256=` and surrounding spaces are accepted and stay correct. A body over 1 MB gives 413. No app secret gives 503.
* Mixed-case path `/API/Hooks/WhatsApp` with a JSON content type still reaches the raw body (200, repeated). `/api/hooks` is not in `INPUT_PATHS`.
* The same wamid sent 10 times at once gives one row and one audit line, all answered 200. Five STOPs at once give one suppression, and every answer is 200.
* STOP variants: NBSP, full-width letters, ZWJ and a trailing newline count as STOP. `stop 🛑`, `STOP!!`, `STOP ALL`, RLO+STOP and `UNSUBSCRIBE` do not. The suite's cross-firm STOP case held.
* Statuses only move the firm's own row (suite WA5, rechecked). A far-future timestamp is stored without a 500.
* Read route: another firm's person and a malformed id give the same 404, and no token gives 401. Case Officer and Case Manager reads give 200 (`agent/client:show`).
* Logs: nothing printed during the run contained the app secret or a person's words, including the 500 paths, which are reduced to the error class. Audit lines hold ids only.
* Walls and triggers: insert-only (update, delete and truncate refused), another firm's person refused, PF-12's forced policy in place.

Verdict: Changes on d93f32f41918c68b2e271933d9c4d815422a9e83: M1, M2 (Major); M3, m4, m5, m6, m7 (Minor).
