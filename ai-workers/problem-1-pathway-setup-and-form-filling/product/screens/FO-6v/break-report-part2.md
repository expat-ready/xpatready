# FO-6v part 2: break report, round 1 (R1.54 BoldSign e-signature, QA-851)

Branch `claude/nice-franklin-4tx5b0` at `a76f916bbb`, compared with `origin/main...a76f916bbb`. API only: the chooser (`signing/choose.ts`), the setting `PLATFORM_BOLDSIGN_WEBHOOK_SECRET` (`config/settings.ts`), the raw body on `/api/hooks/signing` (`signing/hooks.ts` `signingRawBody`, `main.ts:250`), and the adapter changes (`adapters/boldsign.ts`).
How it was run: a scratch Nest app built like `tests/check_fo6v_bind.ts`. It has the raw mount before the JSON parser, PF-23's logger, a catch-all filter that turns `entity.too.large` into 413 as `main.ts:219` does, a scratch database on 127.0.0.1:54329 and the recorded BoldSign stand-in. There was no vendor call, nothing beyond loopback and nothing on :4400 (US$0).
Scripts: `/tmp/claude-0/s/772712386583/scratchpad/break_fo6v2.mts` (BoldSign bound) and `/tmp/claude-0/s/772712386583/scratchpad/break_fo6v2_fake.mts` (the fake through the raw mount). Run each from `prototype/` with `PLATFORM_ENVIRONMENT=local npx --prefix studio tsx --tsconfig studio/api/tsconfig.json <script>`.

## Findings

**M1 (Major): anyone can block BoldSign's webhook calls by flooding the door, because every caller shares one rate-limit bucket.**
- Where: `signing/hooks.ts:50`. This is part 3's code, but this part puts real vendor traffic through it.
- Cause: the limiter counts `req.ip`, 120 calls per rolling minute, and it counts before the signature is checked. The app never sets `trust proxy` (grep in `api/src` finds nothing), so behind the load balancer `req.ip` is the balancer's own address. Every caller, BoldSign included, shares one bucket. Even with the real address, BoldSign sends for every firm from a few addresses.
- Reproduction: script steps A41 and A42. 140 unsigned `{}` POSTs from one address get 429 from call #80 onward (the earlier steps had already used part of the minute). Then a genuine, correctly signed BoldSign event gets `429 TOO_MANY_REQUESTS`, with nothing stored.
- Effect: an attacker who keeps sending about 2 junk calls a second keeps every genuine BoldSign event out. Once BoldSign stops retrying, signatures and completions are never recorded here.
- Expected: a call with a valid signature is never refused because of calls without one. For example, check the signature before counting, or count only failed calls.

**m1 (Minor): a signed body sent with no Content-Type header is refused as "not the provider's own".**
- Reproduction: step A04. A correctly signed body with no `Content-Type` gets `400 SIGNATURE`. The same bytes sent as `text/plain` or `application/x-www-form-urlencoded` get 200 (A03, A05).
- Cause: `express.raw({ type: "*/*" })` (`hooks.ts:30`) does not read a body that has no Content-Type, so the controller gets no body. The refusal is safe, but its wording points the blame at the signature.
- Risk: low. BoldSign is expected to send `application/json`, which the one sandbox run on the Mac should confirm.

**m2 (Minor): turning BoldSign off is close to silent, and its documents are then stranded.**
- Production or test with the API key but no webhook secret binds the process's in-memory fake. The only sign is one `console.warn` (`choose.ts:21-23`; checked with `signingChoiceOf("production", keyOnly)`, which answers `{adapter:"fake"}`). This is documented as the plan until the deploy supplies the secret.
- The risk is the other direction. If the secret is removed from a server that already has `BOLDSIGN` requests, their webhooks get 404 at `hooks.ts:52`, because that provider no longer runs on the server. BoldSign eventually stops retrying, and only the start-up line says why.

**m3 (Minor): a request's provider is not compared with the bound adapter.**
- A `FAKE` request row, made before the secrets were set, is opened with BoldSign bound. `door.ts:280` → `boldsign.ts:100` then calls the vendor with id `fake-<uuid>`, which passes `DOC_ID`. The answer is `LINK_LOST` 409. That is graceful, but it makes a needless vendor call and gives the client a misleading message. `cancel` behaves the same way (`door.ts:155`).

**m4 (Minor): the chooser does not choose the adapter for consultation agreements.**
- `choose.ts:1` says it decides "which SigningPort adapter this server binds". In fact the consultation agreement (FO-3c) keeps its own private fake: `runtimeAgreementPorts(..., signing = fakeSigning())`, `booking/consultation-agreement/controller.ts:29`.
- R1.54's narrowed requirement (P-916: retainer and any uploaded PDF) is met. Only the comment and the module row overstate what the chooser covers.

## What held (evidence: script step, or suite)
- **Forged signatures:** a forged s0 (A13), the wrong secret (A31), a header `t` that does not match the signed `t` (A17), two `t` parts (A16), `T=` in capitals (A20), a header over 1000 characters (A27), the signature header repeated on two lines (A19, which Node joins with ", "): all 400, nothing stored.
- **Signature parts:** `s0=bad, s0=good` (A14) and `s1` alone (A15) are accepted. This matches the vendor's WebhookUtility; both still need the secret.
- **Time window:** an event 10 minutes old (bind suite E2) or 10 minutes in the future (A21) gets 400. 4 minutes in the future gets 200 (A22, inside the 5-minute window). A `t` with leading zeros over 12 digits gets 400 (A23).
- **Event-name header:** the event header naming a different event, repeated, or in another case gets 400 (A24-A26). The `X-BoldSign-Signature` header name in capitals is accepted (A18).
- **Size:** a 1.1 MB body gets 413 `BODY_TOO_LARGE` (A06). A gzip bomb (48 KB compressed, 50 MB unpacked) gets 413 quickly (A07).
- **Bad bodies:** non-JSON (A09), an empty body (A10), a JSON array (A11) and 500,000 levels of nesting (A12), each correctly signed, all get 400. None gives a 500, and no response repeats the body.
- **Body formats:** a chunked body (A02), a gzip-encoded body (A08, the signature on the unpacked bytes) and a body starting with a byte-order mark (A33) are verified on their bytes and get 200.
- **Path variants:** the path in capitals, with a trailing slash, or with a query string reaches the raw parser consistently (A28-A30).
- **Event fields:** an event id over 200 characters or with non-English letters gets 400 before any database write, so never an endless-retry 409 (A34, A35). A 60-letter event name is stored in lower case (A36). A `created` value that is garbage or not a valid date gets 400 (A37, A38).
- **Replay:** the same event again gets 200 `duplicate`, applied once (bind suite E4). The same event id with a different body (A39b) is also treated as a duplicate. Only the vendor can send that, and its event ids are expected to be unique. The genuine Signed event with its own id then applies (A39c).
- **Another firm's document:**
  - The lookup matches on provider and document id together (`service.ts:211`), so a BoldSign event can never reach a `FAKE` row.
  - The event is then applied as the row's own firm.
  - Fetching the signed files checks the envelope's `erFirmId` metadata against that firm (`boldsign.ts:103`).
  - An unknown document id gets 200 "unknown document", with nothing stored (A32).
- **The fake still works:**
  - With BoldSign bound, the fake's door answers 404 (A40).
  - With the fake bound, its viewed, signed and completed events through the raw mount reach SIGNED with one evidence row (`break_fo6v2_fake.mts`).
  - `check_fo6_signing_api.ts`: 71/71 passed. `check_fo6_fake_page.ts`: 18/18 passed. Neither suite mounts the raw parser; the fake script covers that.
  - `check_fo6v_bind.ts`: 25/25 passed.
- **No secret leaks:**
  - Neither the API key nor the webhook secret appears in stdout, stderr, the PF-23 log sink or any of the 180 response bodies.
  - The setting is in `SCRUBBED_FROM_ENV`.
  - The start-up note names the setting only, never a value.
- **Configuration:**
  - Blanks around the secret are trimmed.
  - A secret equal to the API key after trimming is refused, named but not shown.
  - A secret with the API key invalid is refused by the key's name.
  - A secret of 513 characters, or with non-English letters, is refused.
  - A blank secret counts as unset.
  - A secret alone in local is refused for the missing key (bind suite S2).
  - A key equal to the secret except for letter case is accepted. That is acceptable, since they are different values.

Counts: Blocker 0, Major 1, Minor 4.

## Round 2 (head `c605732e9b`; code diff `a76f916bbb..fbf41300ed` plus `5b34d5f4ab`)
Run as round 1: the scratch Nest app, a scratch database on 127.0.0.1:54329, the recorded stand-in; no vendor call, nothing on :4400, US$0. Script `/tmp/claude-0/s/772712386583/scratchpad/r2.mts` (steps B01-B17); route check `/tmp/claude-0/s/772712386583/scratchpad/m1.mts`.

**M1: fixed.** After 130 junk calls (429 from #117 on), a genuine signed event from the same address gets 200 and is stored once (B05, B06). Over the limit, a genuine body signed 10 minutes ago (B10) and a valid signature over another body (B11) get 429.
- Burning CPU on the HMAC does not work. Over the limit, 1 MB bodies with a well-formed header cost 1.83 ms a call. Bodies with no signature header (no HMAC) cost 2.36 ms (B12, B13). Reading the body costs more than the HMAC (0.54 ms in-process, B15). 14 `s0` parts still cost one HMAC (B14). 200 concurrent 1 MB bait calls all get 429 in 655 ms in total (B16). Under the limit, the same body was already HMAC'd in `service.ts:208`, so the new path adds no cost per call.
- Nothing is stored twice:
  - 300 sequential replays of one genuine call over the limit: 300 × 200 `duplicate`, receipts +0 (B07).
  - 100 concurrent replays: receipts +0, no 409 or 500 (B08).
  - 50 concurrent first deliveries of one new event: all 200, receipts +1 (B09).

**R2-m1 (Minor, new): a captured genuine call can now be replayed with no limit for 5 minutes, and each replay writes an audit row.**
- Where: `hooks.ts:65` lets every verified call past the limit. `service.ts:210-212` then makes the cross-firm lookup and `touchFirms` on every call, before the duplicate check.
- Evidence: B07 ran 300 replays in 1.7 s. `audit_event` grew by about one row per replay (166 to 226 inserts and as many updates per 300; Postgres's own counters, so approximate) and gave about 500 commits.
- Effect: one captured call, kept up for the 5-minute window (`TOLERANCE_SECONDS`), adds tens of thousands of firm-trail rows. Before this fix the replays were capped at 120 a minute.
- Precondition: the attacker must hold BoldSign's exact bytes and header. Logs and responses never carry them (round 1 E5), and the shared secret is the platform's, so no firm user can make one. Hence Minor.
- Expected (one option, not new scope): over the limit, take a verified call only once per event id per window, so a replay of a call already received gets 429.

**m1: fixed, no regression.**
- A signed body with no Content-Type, or with a multipart or garbage label, gets 200 (B01-B03). No Content-Type and no body gets 400 SIGNATURE, not a 500 (B04).
- The mount covers only its own path (m1.mts). `/api/hooks/stripe` with JSON still gets its parsed object; with no Content-Type its body stays empty, as on main. `/api/hooks/signing-x/…`, `/api/hooks/signingfoo` and `/api/front-office/x` are parsed as JSON, not raw. `/api/hooks/signing/../stripe` resolves to Stripe's door. `%73igning` matches no route.
- Stripe's and the Connect door's own raw mounts (`billing/routes.ts:27`, `card/routes.ts:21`) are unchanged.

**Anything new:** calls refused before the limiter (an unknown provider gets 404, B17; an empty or non-object body gets 400) are no longer counted, but they touch no database and run no HMAC, so this is not a finding. The new guard in `chooseSigning` throws naming the settings only, never a value (bind suite C1).

**m2 and m3 answers:** I agree with both. m2 is closed by question 1 (the setting becomes required once the deploy supplies it). For m3, no `FAKE` row exists where BoldSign will be bound, and the result is graceful.

**Regression:** `check_fo6v_bind.ts` 30/30 (exit 0), `check_pf24_secrets.ts` 84/84, `check_fo6_signing_api.ts` 71/71, and in `break_fo6v2_fake.mts` the fake reaches SIGNED with one evidence row. No key or secret in any output, log sink or response body; no unhandled error.

Round 2 counts: Blocker 0, Major 0, Minor 1 (R2-m1, new). Round 1's M1 and m1 are fixed, m4 is fixed in words, and the answers to m2 and m3 are accepted.

Verdict: Approve
