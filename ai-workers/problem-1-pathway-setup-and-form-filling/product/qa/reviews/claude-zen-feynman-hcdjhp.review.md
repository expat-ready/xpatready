# Review: FO-8-f2, `POST /api/runtime/cases` refuses a client whose "Open a case?" offer is OPEN

Branch `claude/zen-feynman-hcdjhp`. Code commit `43d0f6b021ce0ea460c321a5bfbd53826d6d60fb` (base `d5cccb8e74`). This is round 1: a full review of `git diff origin/main..43d0f6b021` under the root `REVIEW.md`. The branch head `8c1fa25dab` adds only the PR body record, so the code is the same.
Studio = `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio`.

**0 Important, 3 Nit, 0 Pre-existing**

## What I checked
* **Done when, pass:** check "FO-8-f2 pass" (`studio/tests/check_fo8_prospect_won.ts:251`). It proves 409 `OFFER_OPEN`, `openCase` naming the route, `open-case` in the detail, no case, no `case.opened`, no case number spent, and `offerOf` still OPEN afterwards. With the refusal turned off, the call answers 201 and the check fails, so the test discriminates (the PR's Mutation line agrees).
* **Done when, fail:** check "FO-8-f2 fail" (`:281`). A client from no prospect, and a client whose offer is already USED, both still open with 201. `opened(ana.id)` stays at 1, so this route writes no `case.opened`.
* **The DW2 change from 201 to 409** (`:208`) is justified. While the client update is still uncommitted, the offer reads CHANGED (the client's kind does not match the newest win), and the call would get through with 201. A 409 is only possible if the read happened after the update committed. So the check still proves the wait on the firm's opening lock, and `tDirect >= tChanged` is kept. It also asserts `casesOf(cedarClient) === 0`.
* **My own run:** isolated copy `rv_fo8f2` on :4671 with `PROSPECT_WON_POLL_MS=3600000`: **50/50 passed, exit 0**. Copy stopped afterwards. One run only; the PR reports the two fresh-copy runs.
* **Is keying on `!inTx` sound?** Yes, today. `createCase` has three callers: the persona route (`runtime.ts:1141`, no `inTx`, the one being refused), the offer door (`runtime.ts:283`, which passes `inTx` and is reached only from `openCaseFromOffer`), and the Sample case (`sample-case.ts:76`, which sends no `clientId`, so `given` is null and the check never runs). The web Open a case dialog sends no `clientId` either (`web/src/runtime/cases.tsx:268`). See Nit 3 about keeping this safe later.
* **Idempotency replay.** The replay before the transaction (`runtime.ts` `replay()`) and the in-transaction `REPLAYED` check both run before the offer check. A retry of an opening that already succeeded returns its case, which is right: that client's offer is already USED. `openCaseFromOffer` strips `idempotencyKey` (`prospect-won.ts`, `{ clientId: _c, idempotencyKey: _k, ...given }`), so one path's keys can never replay the other path's opening.
* **Firm scoping and database row rules inside `offerOf`.** The read runs on `tx` inside `inFirm(...)`. That is the same firm scope and transaction in which `openCaseFromOffer` already calls `offerOf(tx, now, opened.id)`, so every table it reads (`module_event`, `runtime_case`, `fo_retainer_version`, `platform_staff`, `config_release`) is already proven readable there. A client with `firmId` null gives a null offer and opens as before. Clients made by `onProspectWon` always carry a firm.
* **Races.** The check runs after `pg_advisory_xact_lock(case-open:<firm>)`, and the client update from a re-delivered `prospect.won` takes the same lock (DW2 proves this). Undo convert (`prospect.unconverted`) does not take that lock. In the worst case the route reads the state just before or just after that commit, and both answers are coherent (refused while OPEN, opened once WITHDRAWN). No partial write is possible: `problem()` throws inside the transaction, the catch rethrows anything that is not a unique-key error, and nothing has been written yet (`made` is null when a `clientId` is given, and the party is created after the check).
* **Error shape.** An RFC-7807-style problem with `code` and `openCase`, the same shape as the other `OFFER_*` refusals. The title differs ("Open it from the offer" rather than "Not possible now"); that is fine.
* **Records and card.** The `MODULE.cases.md` FO-8 line names the new refusal accurately. Not risky (§5): no money, permissions, schema, migration or CI change.

## Findings

1. **Nit (jargon in user-facing words, rule 99 business language).** At `studio/api/src/runtime.ts:380` the `detail` puts `POST /api/runtime/clients/<id>/open-case` in the sentence a person reads. No screen sends `clientId` today, so this text only reaches API callers. Fix: say "open the case from the client's "Open a case?" offer" and leave the path in `openCase`, which already carries it.
2. **Nit (extra work inside a lock).** At `studio/api/src/runtime.ts:379` the full `offerOf` runs (retainer versions, staff lookup, release lookup) only to read `state`. It does this while holding the firm-wide opening lock, so every opening of that firm waits a few more queries. Fix (optional): a small state-only reader shared with `offerOf`, or accept it as it is (it is only reached when a won client's id is given).
3. **Nit (implicit contract).** At `studio/api/src/runtime.ts:379` the bypass is "any caller that passes `inTx`". A future caller that uses `inTx` for something else would skip the refusal without anyone noticing. The comment at `:376-378` documents the assumption. Fix (optional): an explicit `fromOffer` flag on the call, or a line in the `OpenDoor` type's doc comment.

## Questions (left-out work, P-582)
* **The CHANGED window.** The brief refuses only while the offer is OPEN. While the offer reads CHANGED (the prospect was won again as the other type and the catch-up has not updated the client yet, up to `PROSPECT_WON_POLL_MS`, Sample 10 s), the persona route still opens that client's case. The case gets no `case.opened`, and the client is then frozen in its old kind, because the catch-up skips a client that has a case (`prospect-won.ts` catch-up query, `... or exists (select 1 from runtime_case r where r.client_id = c.id)`). This route already behaved this way before the change and it is outside the brief, so it is not a finding. Should the Lead add an X-row to refuse CHANGED as well (409 like `OFFER_CHANGED`)?

## Journey test
Not applicable, so no score. The change is API-only and changes no screen: the Open a case dialog sends no `clientId` (`web/src/runtime/cases.tsx:268`), so no person-facing journey changes. The API behaviour was checked with the suite run above.

**Verdict: Approve**

Reviewer: Approve 43d0f6b021ce0ea460c321a5bfbd53826d6d60fb
