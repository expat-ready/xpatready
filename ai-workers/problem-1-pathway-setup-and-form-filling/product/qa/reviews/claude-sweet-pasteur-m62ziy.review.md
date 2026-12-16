# Review: NIGHTLY-J10-IDS (runtime lane, R1.80), round 1

Branch `claude/sweet-pasteur-m62ziy`, exact head `750e68a3c351d94167658983cf29beebed569a57` (code commit `6a1b0b803b`; the head commit only adds the PR body). Reviewed by an independent reviewer under root `REVIEW.md`. Diff read: `git diff origin/main...750e68a3c3`.

**0 Important, 2 Nit, 2 Pre-existing**

## What was checked
* **Only malformed-id answers changed.** `recruitment.ts:266,269,272,275` wrap `:id`, `:channelId` and `:candidateId` in `idOf` before the service runs `parsed(...)`. Before, the service read the body first (`recruitment.ts:165,176,200,224`), and `reach()` (`:91`) returned 404 for a malformed case id only after the body passed. A well-formed id goes through `idOf` unchanged (it is not lower-cased), so the service sees the same value as before. Lookup, scope, lock, audit and body checks are untouched. The only side effect: a malformed channel or candidate id under another firm's case now gets "No such channel/candidate" instead of "No such LMIA file". The status (404) and code (NOT_FOUND) are the same, and the answer reveals nothing about the case, so this is acceptable. GET `record` and POST `report` take no body, so `reach()` already answers 404 there. This fixes the root cause for these routes: the order of id check and body check. It is not just a symptom fix.
* **The test pair proves it.** Fail case `check_cs98c_recruitment.ts:278-279`: each of the 8 probes gets 400 on main because `parsed` runs first, and 404 with the change. The builder's mutation run backs this up. Pass case `:281-282`: well-formed own ids with an unknown field still get 400, and `counts()` does not change. I ran it on isolated copy `rv_j10ids` on port 4688 at head 750e68a3c3: **55/55 passed**. The pass case returned `[[400,"INVALID",["kind"]],[400,"INVALID",["body"]],[400,"INVALID",["candidates"]],[400,"INVALID",["body"]]]`. I stopped the copy afterwards.
* **Anything missed.** `job-offer.ts:212,215,218` already use `idParam` from `platform/http/input.ts:76`. `routes.ts` body routes already use `idOf` (effacf8e3e). The routes there without `idOf` (`addPosition`, `removePosition`, `warnings`, `clearStep`, GETs) take no body, so the service's `reach` answers 404 first. The other files in `corporate/` declare no controllers. J-10 W5 probes every `…id` path param, and the builder reports it green with 154 routes. I found no other route that still answers 400 to a malformed id.
* Not risky under §5: no money, permissions, schema, migration or CI change. §9 judgement rules: none touched.

## Findings
1. **Nit** (comment overstates behaviour): `recruitment.ts:37-38` and `check_cs98c_recruitment.ts:275` say an unknown field on a well-formed id "still answers 400 naming it" / "with its field". The run above shows that the field named is `kind`, `body`, `candidates` and `body`, never `pf28Unknown`. Fix: reword to "still answers 400 with a field error", as the `ok` line at `:281` already says.
2. **Nit** (duplicated helper): `recruitment.ts:39` adds a third local UUID-to-404 helper. The shared `idParam` (`platform/http/input.ts:76`, used by `job-offer.ts`) does the same job. Keeping the local copy is defensible under "id parsing only", because `idParam` lower-cases the id and that would change uppercase-id behaviour (see 4). Consider moving to it later.
3. **Pre-existing** (unknown field not named): `recruitment.ts:71-75` `parsed()` reports only the first zod issue. A strict-object unrecognized-key issue has an empty path and is reported as `body`, or is hidden by a missing-required-field issue that comes first. So no recruitment write names an unknown field, which falls short of the rule's "400 naming it". J-10 W5 checks unknown-field naming only on routes without path params (`j_10.ts:584`), so it does not catch this. Fix in a later row: report all issues and name unrecognized keys, for example with the shared parser's `fieldsOf` in `platform/http/input.ts`.
4. **Pre-existing** (case-sensitive id match): `idOf`/`UUID` accept an uppercase UUID, but `recruitment.ts:179,227` compare `channelId`/`candidateId` with `===` against the lower-case stored ids. So an existing channel or candidate given in uppercase answers 404. The case id is not affected because Postgres compares uuid by value. Fix in a later row: lower-case in `idOf`, or use `idParam`.

## Questions (left-out work, §1)
* The PR answers the row's mismatch openly: the row names the client routes, which were fixed on 15 Dec, while the red routes were CS-98c's. I agree with keeping it as the row's PR. The tech lead decides.
* Findings 3 and 4 need a register or X-row if the Lead wants them tracked.

## Journey score
Not applicable: this is an API-only change with no screen, so the screen journey-test does not apply. The J-10 W5 evidence is the builder's `walk.mjs j_10` run (21 PASS, 0 FAIL). I did not re-run it here. I re-ran the touched suite (55/55).

**Verdict: Approve**

Reviewer: Approve 750e68a3c351d94167658983cf29beebed569a57
