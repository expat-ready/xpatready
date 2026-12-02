# FO-6v break report: BoldSign adapter (R1.54), commit 7b0b0391d

Target: `prototype/studio/api/src/front-office/signing/adapters/boldsign.ts` (the BoldSign adapter behind SigningPort, `signing/port.ts`), against P-561's conditions.
No UI and nothing bound into the app, so the adapter was driven directly: throwaway tsx scripts with a hostile fake `fetch` and hand-signed webhook calls.
No network, no database, US$0. Scripts (scratchpad, not committed): `attack.mts` (A–F), `e.mts` (form encoding), `hang.mts` (timeout).
Run from `prototype/studio`: `npx tsx <script>`. Line numbers refer to `boldsign.ts`.

## Findings

**M1 Major: two sends of one requestId at once make two envelopes.** `send` lists by label, then posts (l. 114-130). Nothing stops a second call from running between the two steps.
Repro (A1): a stand-in vendor that takes 20 ms to send, then `Promise.allSettled([send(p), send(p)])` with the same requestId.
Expected: one envelope, and the second call refused. Actual: both calls succeed and the vendor holds **2** envelopes.
This breaks the rule that a second send never makes a second envelope. A double-click, a retry by the API part, or two app instances all reach this. The adapter keeps no in-flight guard, and the server's one-send-per-version row (#2038) is not part of this PR.

**M2 Major: the duplicate check fails open on the two vendor behaviours nobody has confirmed.** The check at l. 114-115 counts as "not sent" whenever it finds no row with the label. Three vendor answers lead there:
- A2: the vendor ignores the `Labels` filter (the header comment says this query form is still owed to the sandbox run). The adapter reads only page 1 with `PageSize=10`. After 10 other sends, a retry of the first request is **sent again**, so 2 envelopes carry the label.
- A3: the list rows have no `labels` field. `Records` accepts that silently (l. 56: `labels` nullish). The retry is **sent again**.
- A3b: the vendor answers `{"result": null}`. The retry is **sent again**.

Expected: an answer that cannot prove "not sent" stops the send. Examples are a row without labels, a row whose labels lack ours (the filter was ignored), or `result: null`.
Actual: a second envelope. The sandbox run may confirm the filter works, but as written, a wrong guess about the filter shows up as silent duplicates instead of a loud failure.

**m1 Minor: a lost answer leaves a live envelope nobody can reach.** Repro (A4): the vendor makes the envelope, then the connection resets.
The first call fails with `BoldSignFailed (no answer)`. The retry is refused with `SigningRefused` and never returns the `documentId` it found.
The vendor now holds one live (InProgress) envelope that our records do not name: it cannot be cancelled through the port, and a fresh requestId makes a second one. This matches the contract as written ("refused"), so it is Minor. It is worth a line in challenge.md: should a retry return the found id instead?

**m2 Minor: the signing link is checked only for an `https://` prefix** (l. 58, no host check, nothing anchored after the prefix).
Repro (C): `https://evil.example/phish` is accepted and returned. `https://app-ca.boldsign.com" onload="x` is also accepted, quote included.
`http://…`, `javascript:…//https://` and a leading space are refused (held). Our page puts this URL inside itself, so holding it to the BoldSign host (`app-ca.boldsign.com`) and parsing it with `new URL` would be safer.

**m3 Minor: a failed download reaches the caller unwrapped.** In `file()`, `res.arrayBuffer()` (l. 104) has no try/catch, unlike `readJson`.
Repro (D2): a 200 answer whose body stream fails with `Error("stream broke; echo <key> client@example.com")`. The caller gets that raw error and message, not `BoldSignFailed("download", 200)`.
Real undici gives its own text ("terminated", TimeoutError), so the vendor's body leaking is unlikely. Still, the "only BoldSignFailed, call and status" promise does not hold for downloads. D3 shows the same failure during a JSON read is wrapped correctly.

**m4 Minor: the vendor's content type is passed through for the sealed and audit files** (l. 106).
Repro (D1): the vendor answers `text/html; charset=utf-8`, and `fetchFiles` returns `contentType: "text/html"`. If the API part serves the file with its stored type, a vendor answer becomes HTML on our origin. Both files are PDFs by definition.

**m5 Minor: a webhook can name a signer when two signers match the actor.** `find` at l. 183 takes the first match on either `id` or `signerEmail`.
Repro (F): a signed body whose `signerDetails` holds two entries with the same `id` (pointing at signer 2, then signer 1). It returns **signer 2** where it should return null.
Another body matches the actor id against one entry's `id` that equals signer 2's address while its `signerEmail` is signer 1's. It returns **signer 1**.
Both need a vendor-signed, inconsistent body, so the risk is low. Answering null when more than one entry matches keeps "never the wrong signer" true by construction.

**m6 Minor: genuine events dropped on edge shapes.**
- (a) A header object with `"x-boldsign-event": undefined` returns null (l. 176-177: the key exists, the value does not). A server that copies a missing header as undefined (the `SigningHookCall` type allows it) would refuse every genuine event.
- (b) `created` sent as a numeric string (`"1764644400"`) returns null. `new Date("1764644400")` is invalid, and the schema allows strings.

## What held
- **Region and transport.** Every request went to `https://api-ca.boldsign.com`, with `redirect: "error"`, a signal on every call, and the key only in the `X-API-KEY` header. A hanging vendor (head, or body mid-stream) ends at 30 s as `BoldSignFailed`, without the key (`hang.mts`).
- **Errors.** A `fetch` that throws with the key in its message becomes `BoldSignFailed list (no answer)`. A ZodError for a 301-character name does not echo the name.
- **Form encoding.** Encoded for real (`new Response(form).text()`), a title with CRLF and a fake `Content-Disposition`/`disableEmails` part stays one `title` value. A signer name with `"},{"emailAddress":"victim@example.com` stays inside its JSON string, so the only addresses sent are the two `<uuid>@signers.invalid`. A quoted parameter in the content type cannot add a part, and a CRLF in the content type is refused by `SigningSend`. disableEmails and disableSMS are both sent exactly once.
- **Firm wall.** Firm B's link, cancel and fetch on firm A's envelope all read as not found. Firm A's id in upper case works. A vendor answer naming the firm in upper case, missing metadata, `firmId` of `""`, undefined or `"undefined"`: all not found (fails closed). Document ids carrying `&documentId=`, `?`, `#`, `%26`, a space or a newline: not found before any call.
- **Webhook refused (null, never a throw):**
  - signature and timestamp: a reused signature with a zero added to `t`, `t=999999999999`, 301 s in the future, `s0` of odd length or with non-hex characters, two `t` parts;
  - header shape: a `__proto__=` part (no pollution), a header array, a bad header listed before a good one under another casing;
  - call shape: null headers, an undefined call, a string body, a non-UTF-8 body;
  - content: a mismatched event header, `created: 1e20`, a documentId with `?&`.
- **Webhook accepted:** `s0` in upper case, `t` with leading zeros when it is signed as sent, 299 s in the future, a UTF-8 BOM body (signed).
- **Signer naming.** A missing actor, or an address that is not a uuid, names no signer. A Completed event names no signer. `__proto__`/`constructor` keys in the body did not pollute anything.
- **Vendor answers refused.** `http:` and `javascript:` signing links.
