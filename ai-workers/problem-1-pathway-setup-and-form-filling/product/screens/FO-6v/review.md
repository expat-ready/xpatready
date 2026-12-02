# FO-6v review, round 1: PR #4584 at 7b0b0391d (whole diff, `git diff origin/main...7b0b0391d`)

**3 Important, 1 Nit, 2 Pre-existing.** Verdict: **Changes** (Ship after fixes). Reviewer: a fresh context that did not build it.
Not a risky PR by REVIEW.md §5: no money, permissions, schema, migration or CI. Not a fix PR.

Scope: R1.54 (e-signature with evidence), part FO-6v. A BoldSign adapter behind SigningPort
(`api/src/front-office/signing/adapters/boldsign.ts`), its test `tests/check_fo6v_adapter.ts`, and a module row. Not bound
into the app (by design); P-561 (signing for month one: BoldSign on four conditions) and P-563 (BoldSign confirmed).
Paths below are under `prototype/studio/`.

## What I checked, and what held
* `npx tsx tests/check_fo6v_adapter.ts`: **35 passed, 0 failed** (contract 10/10). `npx eslint` on both files: clean.
* **Wire format against the vendor's SDK (boldsign@4.0.0, read only), all match:** the paths `/v1/document/{send,list,properties,
  getEmbeddedSignLink,revoke,download,downloadAuditLog}` (api/documentApi.ts); the query names `documentId` (properties, revoke,
  download, audit), `DocumentId`/`SignerEmail`/`SignLinkValidTill` (link), `Page`/`PageSize`/`Labels` (list); the `X-API-KEY` header;
  the multipart form (api/apis.ts generateFormData): `files`, each signer as a JSON string under `signers`, booleans as `"true"`,
  `metaData[key]`, `labels`; revoke's JSON `{message}` (model/revokeDocument.ts). Status names (InProgress, Completed, Declined,
  Expired, Revoked; signer NotCompleted/Completed/Declined) and event names (Viewed, Signed, Declined, Completed) match the
  models' enums. Webhook: `t=…,s0=…[,s1=…]`, HMAC-SHA256 over `${t}.${body}`, hex, 300 s: same as WebhookUtility.ts.
* **P-561 conditions on the real request:** Canada host is the only base (`:25`, `:76`). `disableEmails` and `disableSMS` are set,
  addresses are `<uuid>@signers.invalid`, `authenticationType: "None"`, and there is no KBA, identity, OTP, phone, `fileUrls`,
  `useTextTags` or `AutoDetectFields`. The one gap is Important 2.
* **Firm wall:** every read goes through `properties()`, which checks `metaData.erFirmId` (`:94`). Another firm's envelope, one with
  no firm, an unknown id or a malformed id all read as not found, and nothing is revoked. Tested both ways (test `:144-153`).
* **Leaks:** `BoldSignFailed` names only the call and the status. The vendor's body is never read on failure, the key goes only
  in a header (test `:131`, `:155-161`), and a failed fetch's error is dropped (`:80`).
* **Webhook hardening (my own break script):** these all return null and never throw: an array header, a repeated `t`, an empty
  header, commas only, a `__proto__` key, a non-UTF-8 body, a far-future `t`, and an event header that differs from the body.
  The compare is constant-time on equal-length buffers, and the signature is checked before the time. A replay inside 300 s is
  left to the server's per-event receipt (port.ts:43-44).
* **Is the stand-in vendor faithful?** Mostly yes. Its answers use the SDK's field names and statuses; its webhook body is
  `{event, context.actor, data:{object:"document", …}}`, as model/webhookEvent.ts. It is shaped to the adapter in one place:
  it applies the `Labels` filter exactly as the adapter sends it (test `:47`), a form the PR itself lists as unverified (Important 3).

## Findings
1. **Important: unsupported file types are named `.pdf` (bug class: wrong file type).** `adapters/boldsign.ts:117` names every upload
   `document.pdf`, whatever `s.document.contentType` says. One caller sends DOCX: `booking/consultation-agreement/service.ts:228`
   (`contentType: DOCX`), and `signing/service.ts:61` passes the stored file's own type. My break run uploads
   `document.pdf` with the type `…wordprocessingml.document`. The vendor may treat the Word file as a broken PDF, and no test sends
   anything but a PDF. **Fix:** derive the name from the type (`application/pdf` gives `.pdf`, DOCX gives `.docx`). Refuse any
   other type with `SigningRefused` before any call. Add a test that sends DOCX (name `.docx`) and one with an unknown type (refused).
2. **Important: the vendor's Reassign stays on (bug class: unsafe vendor default; P-561 condition (2)).** `adapters/boldsign.ts:116-129` never sets
   `enableReassign`, and the SDK defaults it to true (model/sendForSign.ts:45 `'enableReassign'?: boolean = true;`,
   docs/SendForSign.md:30 "default to true"). The vendor's signing page then lets a client hand the document to any address
   they type. That puts a real, routable address on the envelope, which breaks the claim at `:4-5` ("so the vendor can never mail a person")
   and leaves `disableEmails` as the only guard. Our server's signer then disappears: `signerIn` (`:97-100`) finds nobody, and the
   request is stuck. **Fix:** `form.append("enableReassign", "false")`. Add `enableReassign !== "false"` to `conditionsBroken`
   (test `:108-120`), with a failing case like the emails one (test `:128-129`).
3. **Important: a lost answer can still make a second envelope (bug class: fails open on an unverified vendor filter).** `adapters/boldsign.ts:114-115`
   relies on the vendor applying `Labels=er-<id>`. If the vendor ignores that query form (the PR's open point (c)), it
   returns the account's latest 10 envelopes, none of them carry our label, and the send goes ahead. My break run, with a list
   answer of 10 other envelopes and the same request: **sent again**. The stand-in applies the filter exactly as the adapter
   sends it (test `:47`), so the "second send refused" contract case and test `:137-142` cannot fail on this. **Fix (fail
   closed):** if any returned document lacks our label, the filter did not apply, so throw `BoldSignFailed("list", status)` and
   send nothing. Add a stand-in option that ignores `Labels`, with the expected refusal.
4. **Nit: a cancel that races a completion throws the wrong error (bug class: race maps to the wrong error).** `adapters/boldsign.ts:148-149`: if the envelope
   completes or is declined between `properties()` and the revoke, the vendor's 400 becomes `BoldSignFailed`, not the port's
   `SigningEnded`. **Fix:** on a non-OK revoke, read the properties again and map Completed or Declined to `SigningEnded`.
5. **Pre-existing: the callers' retries are not idempotent (bug class: non-idempotent retry).** All three callers make a new
   `requestId` on every Send (`signing/service.ts:59`, `booking/consultation-agreement/service.ts:225`,
   `signing/any-document/service.ts:125`). So the label check never meets a user's retry: a lost answer leaves a live,
   orphaned envelope at the vendor (client names, per-signature cost) and the retry makes a second one. Even a retry with the
   same id would be stuck, because `SigningRefused` carries no `providerDocumentId` (port.ts:79). This PR's claim is true only
   for a repeat with the same id. For a later row: keep `requestId` stable per version, and let a refused repeat return the
   envelope it found.
6. **Pre-existing: the vendor's expiry is silent (bug class: missing state in the port).** The port has no `expired` event type (port.ts:51), so the vendor's
   `Expired` maps to `other` (`adapters/boldsign.ts:178`). The adapter sets no `expiryDays`, so the vendor's default applies, and our
   request learns of an expiry only at the next link request (`SigningEnded("expired")`).

## Questions (left-out work, REVIEW.md §1, for the Lead's rows)
* **The vendor's set-up ping and the port's promise.** port.ts:44-45 says the set-up ping is "answered 200 and stored, never
  refused as unverified". The SDK lists a `Verification` event type (model/webhookEventMetadata.ts:68). This adapter returns
  null for a signed non-document call, which the door answers 400, and test `:182` asserts that. If the vendor needs a 200 to
  register the webhook, it cannot be registered. The PR raises this as its Question 2; part 2 should settle it, and it may need a
  port type for an event with no document.
* **`enableEmbeddedSigning`** is not sent (SDK default false, model/sendForSign.ts:34). Does `getEmbeddedSignLink` need it?
  Add this to the sandbox run's open points (a)-(d), which I endorse.
* Named as left out by the PR and endorsed: binding the adapter (the chooser, `PLATFORM_BOLDSIGN_WEBHOOK_SECRET`), the raw webhook
  body (`hooks.ts`), adding the signing port to `tools/check-port-contracts.mjs`, and the Mac sandbox run (Done when).

## Screen-review items (D1-D20 quality dimensions, BIC case-side checks)
The PR builds no screen and is API only (the backlog row's area: runtime). So the concept fit, the keyboard pass, the 1024 px
and 200 % pass, the menu words and BIC-01-BIC-20 are **N/A**, and D1-D20 are N/A except D9 (code correctness): Ship after the
three fixes above. D17 and D20 (intended users) are not applicable. Graph (`graph.mjs`): there are no routes or pages for the
adapter (it is not bound), so it has no untested route. Retrofit mapping: none (a new adapter). Each rule has a passing and a failing test, except the
conditions' fail case, which covers emails only (Important 2 adds reassign; the PR body's mutation list covers
`authenticationType`).

## Journey score
**6.5/10, not a pass, but the items it marks down are the three Important ones plus three rows that are N/A without a screen**
(`journey-test-reviewer-2026-12-02.md`).

## What I could not check
The live vendor (its docs host is unreachable; no sandbox key): the actor id form, whether a field is required, the `Labels`
form, the unknown-id answer, the Verification ping, and what Reassign does when emails are disabled. A real screen reader and an
intended user's walk do not apply.

Reviewer: Changes 7b0b0391d7a36a3fab128e135510b679ee78d91f

## Round 2: diff only, `git diff 7b0b0391d..ac10124bc` (head ac10124bcfa4c8ca93e678417babbfa7e8ee6295)

**0 Important, 1 Nit, 0 Pre-existing (new).** All three round-1 Importants are fixed. `npx tsx tests/check_fo6v_adapter.ts`:
**54 passed, 0 failed**. eslint is clean. I reran my round-1 break script on the new head: the DOCX upload is now `document.docx`
with `enableReassign` sent, and a list that ignores the filter is refused (`BoldSignFailed`). All the hostile webhook headers
are still null.

| Round 1 | Status | Evidence |
|---|---|---|
| I1 file named by type | **Fixed (root cause)** | `FILE_NAMES` + refusal before any call (`adapters/boldsign.ts`, `sendOnce`). Tests: DOCX goes up as `document.docx`; `text/html` is refused with no vendor call |
| I2 Reassign on | **Fixed** | `enableReassign "false"` is sent; `conditionsBroken` checks it, with a failing case (the request without it is caught) |
| I3 list fails open | **Fixed (root cause, fails closed)** | `Records` now needs a `result` array and `labels` on every row. Any row without our label throws `BoldSignFailed` and nothing is sent. Tests: filter ignored, rows without labels, null result; each sends nothing and the vendor holds one envelope |
| Nit 4 cancel race | **Fixed** | a failed revoke reads the properties again and maps Completed or Declined to `SigningEnded`. The test forces completion between the read and the revoke |
| Pre-existing 5, 6 | Not fixed, with reasons (PR Question 3) | accepted: they are outside this diff and need a caller or port change (later rows) |

Breaker fixes in the diff, checked for new problems:
- M1, the in-process in-flight guard: the `finally` always clears the key. Tested with two sends at once.
- m2, the sign link must be on the vendor's https host, parsed as a URL: rejects `boldsign.com.evil.example`, `http:`, credentials and quote characters.
- m3, a body that breaks while reading is `BoldSignFailed`, without the stream's message.
- m4, the files must start with `%PDF-`: the SDK's download and audit calls both return PDFs.
- m5, an actor that matches two signers names nobody.
- m6, `created` given as seconds in a string is read.

None of these adds a problem. The fail-closed list does have a cost: if the vendor's real answer for an empty list is `result: null`
or omits `labels`, every send fails loudly. That is safe, and it is already among the sandbox run's open points (c) and (d).

7. **Nit: the comment no longer matches the code (bug class: stale comment).** `adapters/boldsign.ts:203` says "an empty, repeated or other value is not the vendor's call". Since this diff
   (`:205`, `named[1] !== undefined`), a header key with no value is treated as absent. `hooks.ts` maps a **repeated** header to
   `undefined`, so a repeated `X-BoldSign-Event` is now ignored rather than refused (my break run: "event header undefined"
   now gives "event signed"). This is not a security issue: the header is unsigned and the event type comes from the signed body. **Fix:** reword the comment
   ("an empty or other value is refused; a repeated one is ignored, the signed body decides").

Round 2 is the last round (REVIEW.md §6). No Important is open.

Reviewer: Approve ac10124bcfa4c8ca93e678417babbfa7e8ee6295
