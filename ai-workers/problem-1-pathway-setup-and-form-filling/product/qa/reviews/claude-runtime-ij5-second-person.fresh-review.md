# Fresh review: PR #7158, IJ-5 (the Studio's second-person rules on our staff ids)

Reviewer: a fresh reviewer context (REVIEW.md §6), with no earlier round on this PR. It reviewed the whole head
`33c85646d46afd622bad651d26b864dab64103e1` against `origin/main` (`git diff origin/main...33c8564`). It formed its view
before reading the earlier review and break reports. Risky path: permissions (REVIEW.md §5).

**0 Important, 1 Nit, 1 Pre-existing**

## What was checked
* **The shared contract** (`core.ts:263-282`). `actorKey` lower-cases only typed words (`ourstaff:`, `staff:`) and trims, and an empty word is nobody (`sameActor` is never true for `""`). Two staff members with one display name stay two people, because no name is compared. Trimming and lower-casing only make more ids count as the same person, so every second-person rule fails closed.
* **Every second-person rule in the diff** now uses `sameActor` or `actorKey`:
  * release (`studio.ts` `approve` and the pack release, `programs.ts:464-466`)
  * sign-off (`studio.ts` `signoff`)
  * merge approve and reject (`forms.ts:434, 516`)
  * library change and rename decide: the proposer and the person who applied it (`library-changes.ts:139-141`)
  * held file decide (`intake.ts:172`)
  * the "mine" reads (`review-queue.ts`, `review-proposals.ts`)
  
  A grep of `api/src` for `(proposedBy|submittedBy|createdBy|appliedBy|approverId)\s*===` and `=== actor.id` turns up no other second-person check. The remaining raw comparisons are owner-only checks (see P1).
* **`canRelease` with no author found** (`studio.ts:1128`, `[""]` fallback). `contracts/rules.ts:29-40` compares the approver with the author and with the submitter. An empty author key never matches a real approver, so the submitter is still refused, and a different approver still releases (part c, 201). `publishRow` and `newPackVersion` get the real `authors` list, never the `[""]`.
* **`draftAuthors`** now returns one key per person with empty ids dropped (`studio.ts:1054`). Release rows therefore store normalised ids. IJ-4 already writes these ids in lower case, so nothing changes for existing data.
* **Names (Lead 8's ruling on #6888, Question 9).**
  * The Studio-only readers (combination view, AI batches, people state, the 409 messages, sameRevision) are behind `readerOf` (studio area) or the Studio staff door. Only configuration people read them.
  * `/api/releases` (case-side) passes a fixed role string, so `actorNameOf` never reads a name there.
  * `/api/activity`: firm staff never hold `review` (`platform/identity/keys.ts` `dutiesOf`; simulated firm actors have `case` only). They always take the `firmId` branch (`studio.ts:1299`), which calls `peopleNames(e.actor)` with no names map. That gives "ExpatReady staff member" whatever the database wall does. It also rebuilds `summary` and drops `detail`.
  * The client side reaches neither route with our staff's names.
* **`sameRevision` inside a transaction** reads the name through the caller's `tx` (`studio.ts:919`). The other two callers run outside a transaction and use `this.db`, which is correct.

## Test run (own run, isolated copy `fr_ij5` on 4597)
`zsh studio/tools/isolated.sh fr_ij5 4597 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`, then
`npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_ij5_second_person_staff.ts 4597 xr_studio_fr_ij5`:
**39 passed, 0 failed, exit 0**. Each Done-when line has a passing check:
* "the same staff member cannot submit and approve one release": `IJ-5 fail (a)` (409, nothing released), plus `(b)` with the stored id re-cased and `(f)` with no author found.
* "two different content staff can": `IJ-5 pass (c)` (201).
* "an old line written as user-A still reads 'Configuration author'": `IJ-5 pass (d)`, plus the firm reader check `fail (d, Lead 8 on #6888)`, which uses a real firm staff session (`x-staff-session`).

**Own mutation:** in `studio.ts`, `authors.length ? authors : [""]` was put back to `authors`. Result: **38 passed, 1 failed**: `FAIL IJ-5 fail (f, breaker Blocker) … {"status":201, … released}`. The file was restored afterwards (`git status` clean) and the copy stopped.

## Findings

**N1 (Nit, raw id on screen).** `studio.ts:455`: the combination view's `approver` used to fall back to "Approver" for an id it did not know. It now calls `actorNameOf`, which returns the stored word itself for any id that is neither simulated nor `ourstaff:`, for example `staff:<uuid>` or `system:studio`. Only Studio staff read this view, and today only an approve-duty holder approves, so the effect is small.
* Fix: keep the old word for an unknown id, e.g. `const n = actorNameOf(id, staffNames); n === actorWordOf(id) && !/^ourstaff:/i.test(id) ? "Approver" : n`. Or give `actorNameOf` an optional fallback.

**P1 (Pre-existing, inconsistent identity compare).** The owner-only checks still compare raw ids with `!==`:
* `library-changes.ts:215, 296` (correct, withdraw)
* `lifecycle.ts:284, 346`
* `library-items.ts:284`
* `intake.ts:158` (the uploader records the IRCC page)
* `proposals.ts:970`

These fail closed, so they are not a second-person bypass. If a stored id is spelt in different letter case, its own owner is refused. Log them for IJ-6 next to the PR's Question 4 (the same files' "A person" name helpers): one `sameActor` call each.

## Questions (left-out work, P-582)
The PR's Questions 1-4 already cover what it leaves out:
* raw `ourstaff:` ids sent to firm readers on `/api/releases` and `/api/activity` (Question 3, for IJ-6)
* the "A person" name helpers (Question 4)

P1 above adds the owner-only comparisons to the same row. There are no further questions.

## Journey test (reviewer role, `.claude/skills/journey-test`)
This PR is API only, and the web comes with IJ-6, so no screen was walked in a browser. I took the journeys through the API instead, with the three Sample content staff sessions and a firm staff session (the test above), plus the mutation run.

Score: **8.5/10 on the API journey**:
* task completed 1
* next step obvious ½ (the refusals say who must act; the web is not built yet)
* plain words 1 ("you submitted it, so a different person releases it")
* feedback and state 1
* correct data 1 (release rows store normalised staff ids; nothing is released on a refusal)
* error recovery 1 (25 stale saves at once: 409, no 500)
* accessibility and screen sizes ½ (not testable: no screen)
* speed 1
* visual quality ½ (not testable)
* trust and sources 1 (firm readers see a role, never a name)

I could not test a real screen reader or a person's unaided walk; both wait for IJ-6.

## Verdict
No open Important. The permissions path holds: every second-person rule compares one key per person, empty is never
anybody, and no firm or client reader receives a staff name. N1 and P1 do not block.

Fresh reviewer: Approve 33c85646d46afd622bad651d26b864dab64103e1
