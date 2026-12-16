# Break report, round 3: AG7-IMPORTCASE (R1.35, import: a case opened by an import), PR #6424

Head attacked: bf854630d93efdc4f22336fba4a6a27c54413c75 (diff `fb33869fcb..bf854630d9` only, as the tech lead allowed).
**Verdict: Approve** (no Blocker, no Major; 1 Minor, which can wait for AG7-IMPORTCASE-UI).
Setup: a clean `git archive bf854630d9` in my scratchpad, served as isolated copy `brk3_ag7` on :4756 (PLATFORM_IDENTITY=local; started and stopped in the same command each time; never :4400). On that copy `tests/check_ag7_importcase.ts` passed 22/22, including the new DW8 fail case and DW9. The attacks went through HTTP with `x-actor` (start, preview, list, confirm), plus an in-process Runtime for the imports, as the row test does, and a second psql session for the lock races. Route: Sample "Study, then work" (`sp.outside`). The case facts used were `case.representative_form_action` and `case.student_living_arrangement_in_canada`; the principal fact was `person.family_name`.
Paths below are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`.

## Round 2 findings, re-tested
| r2 | Result on bf854630d9 |
|---|---|
| N1 (a case-level proposal stuck after "Start next stage") | **Fixed.** The start now refuses with 409 `imported_values_wait`, nothing started, while an imported value about the current application waits (`api/src/case-stages.ts:252-253`). Every attempt is in the table below. |
| N2 (`importedBy` was caller text) | **Fixed.** Sending `importedBy: "staff:someone-else"` in the body is refused 400 (`Unrecognized key: "importedBy"`), and nothing is written (0 cases, 0 subjects). On an import by user-O, the proposal line reads "Imported from old-system.csv, 2026-12-12, by user-O". `imported_by` is user-O, and the audit line's actor is also user-O. An in-process caller that passes `by = "staff:other"` gets "by staff:other" on the line and in the audit, so the two records always agree (`api/src/case-import.ts:54-55,67`, `api/src/runtime.ts:461`). |
| N3 ("Uses a representative" refused at the import) | Not changed; the PR body gives its reason. Not re-tested (outside this round's scope). |

## N1 attacks
| Attempt | Expected | Actual |
|---|---|---|
| A. One case-level proposal, "Start next stage" as user-O | 409, nothing started | 409 `imported_values_wait`: "1 imported value about this application still waits for your confirm on Verify imported values. Confirm it first … Nothing was started." Stages are still `CURRENT,NOT_STARTED`, and no new participant was added (still 2). |
| A. The same case, start and confirm as the client (user-P) | 403 | 403 for both. The role check comes before the wait. |
| A. Confirm, then start | 201 | Confirm 201 (it fills IMM 5476). Start 201, giving `ENDED_NEXT_STARTED,CURRENT` and 3 participants. |
| B. Two case-level proposals, one confirmed | 409, count 1 | 409 "1 imported value … waits". After the second confirm the start goes 201. |
| C. One principal-only proposal | The start is not blocked | Start 201. The proposal stays PROPOSED and is confirmed after the move (201, fills IMM 5475, 5476, 5707, 5710). |
| C2. One principal and one case-level proposal | 409, counting only the case-level one | 409 "1 imported value". |
| D. A direct case | Starts as before | The preview reads `refused: null`, and the start returns 201. |
| D. Ordinary refusals | Unchanged | Start on the last stage: 409 `last_stage`. Stale version: 409 `stale`. UCI "abc": 400 with the field's words. Client: 403. |
| E1. Confirm and start fired together, 10 rounds (in both orders) | Never a started stage with a waiting proposal | 10 of 10: confirm 201, start 201, CONFIRMED, `ENDED_NEXT_STARTED,CURRENT`. In every round the confirm reached the case lock first. |
| E2. The confirm's transaction held open for 2 s (a temporary trigger sleeps in the proposal's move); start fired during it | The start waits or refuses, and never ends the stage under an open confirm | The start waited 1.4 s on the case row, because saveAnswer takes `FOR KEY SHARE` for a case-level answer (`api/src/runtime.ts:884`). After the confirm committed, it found 0 waiting and returned 201. The proposal was CONFIRMED. |
| E3. psql holds `runtime_case FOR UPDATE` for 2 s; a start, then a confirm 150 ms later | The two run one after the other | The confirm reached the queue first (the start's preview work takes longer than 150 ms), so the confirm returned 201 and then the start 201. |
| E4. The same as E3, but the confirm comes 1.5 s and 2.5 s after the start, so the start is surely first in the queue | The start refuses and the confirm still works | Both times: start 409 `imported_values_wait` with stages unchanged, then the confirm 201, then a new start 201. **Neither order leaves a proposal that can never be confirmed.** The start counts committed proposals under `FOR UPDATE`. A confirm in progress either holds `KEY SHARE`, so the start waits, or has not yet committed, so the start counts it and refuses. |
| GET preview while a value waits | The preview says the start will be refused | **Not the case: see M1.** The preview returns 200 with `refused: null`, a `to` stage and nothing about imports. |

## New findings

**M1, Minor: the "Start next stage" preview does not say that an imported value is waiting, so the officer only learns it from the 409 after filling the form.**
`preview` (`api/src/case-stages.ts:161`) returns `compute()`, and compute knows nothing about imported values. The new check runs only inside `start` (`case-stages.ts:252-253`). The preview is documented as "what 'Start next stage' will do, worked out before the click", and it already carries the other refusals in `refused` (last stage, cannot start). On case A it showed a startable next stage. The officer types the key details (UCI, permit dates) and a reason, presses start, and only then gets the 409. Nothing is lost or wrongly written, and the 409's words are clear. This round is API only, and the Verify imported values screen is AG7-IMPORTCASE-UI, which is why this is Minor.
Reproduce: open an imported case on `sp.outside` with one `case` value, `GET /api/runtime/cases/:id/stages/next` as user-O (200, `refused: null`), then POST the same start (409 `imported_values_wait`).
Possible direction (the builder's choice): add the count to `compute()` as a `refused` reason or a separate `imported_waiting` number, and keep the re-check under the lock in `start`.

Observation, not a finding: the 409 names "Verify imported values", a screen that is not built yet (AG7-IMPORTCASE-UI, on this row's Not built line). Until that screen exists, the words point to a place an officer cannot reach. The screens lane may want to check that wording when it builds the screen.

## What held
* **The new check reads the right subject:** `cur` is the whole CURRENT stage row, so `applicationSubjectId` is always present, and a principal proposal never counts (C, C2).
* **The refusal writes nothing:** it is thrown inside the start transaction, after the key details and reason checks and before any write. The stages, participants and pins are unchanged (A, B, E4).
* **There is only one way to end a stage:** a search of `api/src` finds `ENDED_NEXT_STARTED` written only by `CaseStagesService.start`, so no other path can strand a proposal.
* **Ordinary stage starts:** the direct case, last stage, stale version, key-detail check and client role all behave as before (D).
* **The row test:** 22/22 on the copy, including DW9 (fail and pass) and the new DW8 trigger case (a failed move saves no answer; a retry confirms).
* **Clean-up:** each copy was stopped by its own `trap`, and its database and files were removed. The local PostgreSQL cluster was not running when I began; I started it for the copy and stopped it afterwards. No tracked file was edited. The probes live only in my scratchpad (`r3/…/tests/brk3_probe.ts`, `brk3_probe4.ts`).
