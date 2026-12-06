# Break report, round 1: FO-12s-f1 (R1.36 clause 2 "Message many skips and counts those without"; QA-895)

Breaker, 6 Dec. PR #5517 (draft), exact head 5dc4eebdca2a3b5bec0af771283d86fa25b4fd46. Read: concept r2, challenge, brief,
build-notes, `git diff origin/main...5dc4eeb` (`bulk/service.ts`, `bulk/routes.ts`, `message-many-dialog.tsx`, the tests).
Isolated copy `brk_f1` (first on :4692, which another lane's copy `rev_j36` then took over by restarting on that port,
so the rest ran on :4697; stopped at the end). Local identity, live AI off, local email adapter, US$0, Sample rows only.
Attack scripts were temporary (deleted), nothing else written. Scope: concept §2-§6 (BR-1..BR-6) only.

## Verdict: **Approve** (0 Blocker, 0 Major, 2 Minor)

## Findings
**m1 (Minor): the preview key is not a secret, so a client that recomputes it gets past the "forged echo → 409" check.**
`service.ts:104-107`: the key is a plain sha256 over data the client already holds (the words, the filter and the people
the preview returned). Repro (API, Case Manager token): preview a list of Cy (consent) and Dee (no consent); record consent
for Dee; Send with `willSendIds:[Cy,Dee]`, `skippedAs:{}` and the original key → 409 (holds). The same body with
`previewKey = sha256(JSON.stringify([listKind, channel, templateKey, subject, body, sortedFilter, [[Cy,"ELIGIBLE"],[Dee,"ELIGIBLE"]]]))`
→ 202, recipientCount 2, Dee gets the email. Same with a lead that joined after the preview (Fay): echo it plus a
recomputed key → 202 and Fay gets it, although the preview never named her. Impact is limited: only a holder of
`agent/communication:bulk-send` can do this (that person could also preview again), and consent, quiet and the frequency
limit are still checked at the click and by the worker. The dialog always echoes honestly, so the R1.36 clause 2 walk holds.
But build-notes §1 and the check line "a forged willSendIds → 409" claim more than the code delivers, and main had the
same gap (the key was words and filter only). Suggested fix, no migration: an HMAC with a server secret in place of the
bare sha256, plus a check line that recomputes the key. Otherwise, word the claim as "a changed echo", not "a forged echo".

**m2 (Minor): at 375 px the list-changed line is out of view when focus lands on Preview.** Repro: a 375×800 viewport,
preview, a lead closes, then Send. Focus moves to Preview in the footer (BR-3 holds) and Send is off. The status line
"The list changed since your preview…" sits above the preview box, below the fold (screenshot
`/tmp/claude-0/s/275960445445/scratchpad/shots/stateB-375.png`, not committed). A screen reader announces it (`role=status`).
A sighted phone user sees only a disabled Send until they scroll. At 1024 and 1440 px the line is in view. Suggested
fix: scroll the line into view when focus moves (`scrollIntoView({block:"nearest"})`).

## Attacks that held (expected = actual)
* **Join after the preview** (qa probe `probe_r1_36_preview_people.ts`) → 409 PREVIEW_AGAIN, Mo gets 0 emails.
* **Leave after the preview:** a lead closed through `/leads/:id/close`, or moved out of the open view → 409 "The list
  changed since your preview…", no `auto_bulk_send` row. UI: the list-changed line, focus on Preview, Send off, heading
  "Preview, out of date".
* **Skipped in the preview, consent given before Send** (API and UI) → 202, that person not sent, row
  `SKIPPED_NO_CONSENT`, 0 emails (BR-2, "lower, never higher").
* **Consent withdrawn after the preview** (`ConsentStore.withdraw`) → 202, recipientCount 1, skippedCount 1, 0 emails to
  that person. The same Send without the echo → 409 (as documented).
* **Malformed echoes:** duplicate ids, an id in both lists, an upper-case uuid, an unknown extra id, `__proto__` as a key,
  empty `[]/{}` on a non-empty list → all 409. Only one of the two fields, `ELIGIBLE` or an unknown value in
  `skippedAs`, a non-uuid, `null`, 5,001 ids → all 422 with the field named. A 4.95 MB body (90k-key `skippedAs`) → 413
  in 18 ms, and the next good Send → 202 in 44 ms.
* **Wrong role / firm:** the Case Officer gets 403 on preview and on Send. Another firm's Owner replaying our body or
  requestId → 422 (unknown source), with nothing written and no cross-firm repeat.
* **Replays and races:** two Sends at once with the same requestId → one send (202 `repeated:false` and 202
  `repeated:true`, same id). The same requestId replayed with a junk key or echo, or after the list changed →
  `repeated:true` with the first counts. One email in total. (Two clicks with different ids → two sends: R4-m1, outside
  this concept.)
* **Same person on two leads** → one recipient, through the newest lead. If the newest lead leaves, the older one keeps the
  person on the list, so the people are unchanged and Send → 202. Correct, because it is the same person.
* **Keyboard only:** Tab to Message many, type, Preview, Send, then the 409 puts focus on Preview. Enter previews again,
  the new counts show, and the line clears. Send → results page; Back → the leads list (no stale dialog). No page errors.
* **Non-English and odd words:** "Héllo {{ first_name }} — 你好 مرحبا" previews and sends.
* **axe** (WCAG 2.2 A/AA) on state B at 375, 1024, 1440 px and 640 px (1280 at 200 % zoom): 0 violations, no sideways
  scroll, footer visible. The builder's switch from opacity to a border plus the words "out of date" is right
  (build-notes §3).
* **The builder's server check** `tests/check_fo12c_bulk.ts`: 47 passed, 0 failed (the eight FO-12s-f1 P lines included).

## Not findings (by scope)
The doubt state keeps "press Send again" while Send is off after a 409. Concept BR-3 keeps today's doubt words by
decision (challenge m1), and Close and check gets the focus. The list and the eligibility are read before the write
transaction, as on main; the worker checks again at send time. A merge between preview and send was not run (the
tombstone constraint refused a raw merge). It takes the same path as a leave (`mergedIntoId` drops the person,
`audience.ts:58`).
