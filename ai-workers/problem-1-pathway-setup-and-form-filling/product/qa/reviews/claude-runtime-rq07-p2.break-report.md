# Break report: RQ-07-P2 (linked cases, part 2), breaker run (permissions)

Commit under test: `1ad35fddaa389c1ecf8f372fc0cefbf75cae30c0` (branch `claude/runtime-rq07-p2`). Breaker, 13 Dec 2026.
Copy: `isolated.sh brk_rq07b 4745 start --ttl 60 PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500`, stopped at the end
(database dropped). Never :4400, never :4741. US$0, no model calls, Sample data only. The builder's
`check_case_rq07b_links_page.ts` ran 17/17 on this copy first (it seeds the firms and the Visitor visa).
Scripts (scratchpad, not committed): one API attack script, one scope script, two Playwright scripts at 1440 px.
Roles changed on this copy only, and put back after each script (checked): CASE_OFFICER and CASE_MANAGER without
`agent/case:view.all` (scoped editors), READ_ONLY plus `agent/case:edit` (edit without create), BILLING_FINANCE plus
`agent/case:create` (create without edit).

Note: while this run went on, another session edited the same checkout (uncommitted changes to `open-for-client.ts`,
`case-links.ts`, `runtime.ts`, `case-links.tsx`, `clients.tsx`, a "review r1 I-1" fix, later reverted from the tree).
The copy's server started before those edits, and the API attacks ran against 1ad35fdd. Line numbers below are 1ad35fdd's.

## Findings

**F1, Minor: the panel and the toast name the case from the address, not the case that gets linked.**
`clients.tsx:327-330` (`presetOf`) takes `fromNumber` and `newCaseFrom` from the address separately. `clients.tsx:410`
shows "Linked to {fromNumber}" and `clients.tsx:400` toasts "linked to {fromNumber}". Nothing checks that this number
belongs to the case id. The server links the id. Together with Q1 (a source of another client is accepted), a crafted
address writes a link to another client's case while the screen names the person's own case.
Repro: as user-R, open `/clients/<P>?newCaseFrom=<Q's case id>&kind=REAPPLICATION_OF&fromNumber=<P's case number>`.
Expected: the label names Q's case, or the panel refuses the mismatch. Actual: the label says "Linked to C-2026-00021"
(P's case) and the toast says "Case C-2026-00039 opened for Pia Sample, linked to C-2026-00021.". The `case_link` row
points to C-2026-00022 (client Q), and the new case's header says "Linked: C-2026-00022". No permission wall is crossed:
the user may open both cases, and the header shows the truth afterwards. It is wrong words at the moment of the decision.

**F2, Minor: browser Back after the opening reopens the preset panel with a fresh key.**
`NewCasePanel`'s success path, `clients.tsx:401-402`, navigates to the new case without first clearing the
`?newCaseFrom=…` parameters (only Cancel or New case clears them, `clients.tsx:353, 362`). Repro: open a linked case
from the panel, then press Back. Actual: the URL still carries `newCaseFrom/kind/fromNumber`, and the panel is open
again with the link preset and a new create-request key. Choosing a program and clicking Open again makes a second
linked case, so the double-click guard does not cover this. Expected: Back shows the client page without the panel
(for example, the parameters replaced before navigating).

**F3, Minor: a retry with the same create-request key but a different `linkFrom` answers 201 as if it were the same request.**
`createCase`'s fingerprint (`runtime.ts`, `request` without `linkFrom`; `open-for-client.ts:79` strips it) ignores the
link, unlike every other field. That other field gets 409 "This idempotency key was already used for a different case
request". Repro (API): (a) open with key K and no link, then K with `linkFrom` → 201, `created:false`, same case, 0 links;
(b) K with RELATED, then K with REAPPLICATION_OF, then K with another source → all 201, the same case, one RELATED link.
In the UI this needs a lost answer followed by a kind change, and the toast then says "linked" with the old kind.
No case or link is ever duplicated, and no forbidden source gets through: a replay naming another firm's case is still
404 before the replay (`open-for-client.ts:62`).

**Q1, not a finding (the builder's own Question 1 in the PR):** `linkFrom.caseId` may be a case of another client of
the firm (A7: 201, one link). Part 1 has the same reach. Its only new effect here is F1's mismatch.

## What held (each tried, expected = actual)
* Wrong role: create without edit + `linkFrom` → 403 "needs the right to edit cases", 0 cases (builder D4 too). Edit
  without create (READ_ONLY + edit) → 403 MISSING_PERMISSION (agent/case:create), 0 cases. No token → 401.
* Scope: a scoped editor (user-T, view.own, file owner of client Q only), with `linkFrom` = P's case (out of scope)
  → 404 "No such case to link to in your firm.", 0 cases. Q's own case → 201 with a link. The 404 words are
  identical for a random id, another firm's case and an out-of-scope case (no existence oracle in the body).
* Other firm: firm B staff on firm A's client → 404 "No such client." (with their own source) or 404 "case to link
  to" (with A's source). Nothing is written either way. The list and end routes give 404 to firm B.
* Kind and shape tampering: `null`, `{}`, lower-case kind, `STREAM_CHANGED`, `WORKER_PERMIT`, an extra key, a
  `__proto__` key, an array id, and a SQL-ish id each give 400 naming `linkFrom`, and 0 cases. An upper-case uuid is
  accepted and stored as canonical.
* Transaction: the builder's D5 (a trigger that throws on `case_link`) → 500, no case, no link, no `case.opened`;
  re-run here green. Race, same key + link ×6 at once → 6×201, 1 case, 1 link. Different keys ×6 → 6 cases, 6 links,
  none half-written.
* A self-link cannot be built (the new case's id does not exist before the transaction).
* End route: via an unrelated case of the firm → 404 "No such link on this case". A user without edit → 403 (D2).
* UI parameter injection: `kind=<img onerror…>` and `kind=WORKER_PERMIT` fall back to "Related". `fromNumber` with markup
  or a newline is not shown ("Linked to the earlier case"). No dialog fired, and no page errors.
* UI with another firm's case id in the address: the panel opens, Open shows "No such case to link to in your firm.",
  and 0 cases. Cancel clears the parameters (URL back to `/clients/<id>`).
* UI, create without edit (BILLING_FINANCE + create) at the preset address: the panel does not open itself.
  On the case page: no "New case from this case" and no End link. Not checked: this user's client page also
  showed no New case button and no links line after 4 s. It was not looked into (maybe a client-page key), so it is
  not claimed either way.

## Verdict
No Blocker, no Major. The server's walls (key, scope, firm, kind, one transaction) held under every attack.
The three findings are Minor UI and contract consistency issues.

Breaker: Approve 1ad35fddaa389c1ecf8f372fc0cefbf75cae30c0
