# Review round 1: PF-4ps part (b1), the client portal stream read (R1.62)

Branch `claude/loving-cray-reznhf`. Code reviewed at b3da70622ecc345bf43163ef62ad89c9ccaf00a4 against base 0a84675873. I also read the diff from b3da7062 to e730b0bbf8d72600013c0b22a609d6baef803d5b: it only adds the "Push guard" paragraph to the PR body and changes no code.

**0 Important, 3 Nit, 0 Pre-existing**

## What I checked
* The whole diff (6 files, 360 lines added, well under 800). I compared it with concept §3 BR-6 and BR-7, §6 "New in (b1)" and §8, and with challenge M1. I also compared it with `client-identity/service.ts`, `guard.ts`, `keys.ts` and FO-14's `Engagement.streamFor` / `delivered` / `treeOf`.
* **Own items only.** `streamFor(c.firmId, c.personId)` takes both values from the guard's client context. Nothing comes from the request. `delivered` filters on `firm_id` and the person's merge tree in that firm. A client cannot ask for another person's stream.
* **Case naming.** A case is named only if it is in `ownCases`. That uses the same rule as `ClientIdentity.ownCases` (`case_client.fo_person_id`, firm-filtered, joined on the `(id, firm_id)` pair). Any other case id becomes null, so the number and id are never sent (ST5 fail).
* **Merge trees.** The stream includes updates of merged-away records, as FO-14 does. If such an update points at a case whose `case_client` still names the merged-away record, it reads "General". This matches `/api/portal/cases`, so nothing leaks. FO-9b's merge re-points `case_client.fo_person_id` anyway (`merge/columns.ts:45`).
* **Firm walls (PF-12).** `ownCases` and `readSetting` run inside `withFirm(c.firmId)`. `streamFor` sets its own firm. ST3's Kolkata check would fail if the zone setting were read outside the wall (the walled table would read nothing and the default zone would apply).
* **Time-zone dates.** `Intl.DateTimeFormat("en-CA", {timeZone})` gives `YYYY-MM-DD`. ST3 uses 23:30 on 10 Mar 2026 in Toronto, which is after the DST change on 8 Mar (EDT), so 03:30Z on 11 Mar. The expected values are correct.
* **Query parsing (PF-28).** `strict({caseId})` is used through `parseInput`:
  * an unknown field gives 422;
  * a repeated `caseId` (an array) gives 422;
  * an object (`caseId[x]=`) gives 422;
  * a malformed id, another client's case, another firm's case or a random id each give the same 404 text as `/api/portal/cases/:id` (ST6, which compares the text).
* **Sign-in plane (BR-6).** These are handled by the existing guard: suspended gives `CLIENT_PAUSED`, revoked gives `CLIENT_REVOKED` (each with the concept's words), and a staff token, no token or a signed-out session gives 401 (ST7).
* **Module boundary (M1).** `PortalController`, `routes.ts` and `front-office-activity.ts` are unchanged. The port is bound with `useExisting: Engagement` in the feature file, which is the composition root that M1 prescribed.
* **I ran the suite myself.** `npx tsx --tsconfig api/tsconfig.json tests/check_pf4ps_portal_stream.ts` gave 30 passed, 0 failed, exit 0.
* **I ran one mutation myself.** I removed the `!own.has(filter)` check in `stream.ts:142`, and ST6's fail check went red: another client's, another firm's and a random case answered 200. I then put the file back; `git status` is clean.

Each Done when line has a named pass and fail, and they hold. There is no screen in this part, so no journey was walked. Journey score: not applicable (API only; J-62 comes with (b3)).

## Findings

1. **Nit: a claim the code does not fully keep (filter after the cap).** `api/src/platform/client-identity/stream.ts:148`. `?caseId=` filters the newest 20 updates across all of the person's cases, not the newest 20 of that case. A case whose updates are all older than the person's 20 newest shows none on its Case page. The PR body says the filter "keeps that case's updates". Fix: either say "of the 20 newest" in the PR body and concept §4, or push the case filter into the query. That second fix is a change to FO-14's `delivered` and needs the tech lead's word, so it is better as a follow-up than in this PR. It sits with PR question 1.
2. **Nit: inconsistent refusal (input bound).** `stream.ts:127`. `caseId` has `.max(100)`, so an id of 101 characters or more gets a 422, while the PR body says "any other value … is the same 404". It leaks nothing, because a real case id is never that long. Fix: drop the `.max(100)` (the UUID test already bounds it), or note the 422 in the PR body.
3. **Nit: weak test (proves little).** `tests/check_pf4ps_portal_stream.ts:330`. "Another firm's client reads none of firm A's updates" passes even without a firm wall, because firm B has no updates at all and Client C's person id differs. Fix: give Client C a delivered update in firm B, then check that Client C sees only it and that Client A never sees it.

## Questions for the tech lead (left-out work, P-582)
* PR question 1 (server-side `?caseId=`): I agree with keeping it. It makes the single 404 the Done when asks for. See Nit 1 about the cap.
* PR question 2: the PF-28 sweep's `DOORS` does not cover `/api/portal`. This needs a follow-up row; ST8 covers this route only.
* The "Not built" items are named in the PR body: per-case "last update", the staff "Tell the client" box, and the screens.

Reviewer: Approve e730b0bbf8d72600013c0b22a609d6baef803d5b
