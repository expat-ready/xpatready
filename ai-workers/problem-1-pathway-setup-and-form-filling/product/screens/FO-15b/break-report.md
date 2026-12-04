# FO-15b break report, round 1

**Target:** `claude/runtime-fo15b` at 562eacfb2b (diff b3a16c1e2a..562eacfb2b): the lead's assessment API on EligibilityPort.
**How:** a scratch copy of `tests/check_fo15b_assessment_api.ts`'s setup (its own scratch DB on 127.0.0.1:54329, Nest app on a
random port with the port's fake, local sign-in tokens), attacked over HTTP and over SQL as `xr_app` with `app.firm_id` set.
Erasure went through the daily job, as the app. Port 4400 was not used. The scratch DB was dropped. The branch's own suite passes (33/0).
Paths are under `prototype/studio/`.

## Findings

**I1 (Important): saving 7 or more answers in one call returns 500.** `PUT .../assessment/facts` with 7 facts
(`sample.key_number_0..6`, value 1) → 500, and nothing is saved. 6 facts → 200. The audit line's `detail.set` joins every
`role:key` into one string (`api/src/front-office/assessment/service.ts:178`, `.slice(0, 2000)`). But the audit port caps
each detail string at 200 characters (`ports/audit.ts:18`, `DetailScalar … max(200)`), so `writeAuditWithAlarm` throws a ZodError.
A real release that asks for more than about 6 facts cannot be saved from one form. DW13 only puts 4 keys.
Repro: put a person with a lead, then `PUT {facts:[7 × {role:"principal",key:"sample.key_number_N",value:1}]}` → 500 and `audit_write_error` in the log.

**I2 (Important): one run of 6 or more releases returns 500.** `POST .../assessment/run` with 5 releases → 201, and with 6 → 500,
nothing stored. `detail.assessmentIds` is 6 × 37 characters, over the 200 cap (`service.ts:229`). `detail.outcomes`
breaks the same cap at about 11 releases. The route's schema lets in 20 (`routes.ts:85`). Repro: add 6 releases to the fake and send all 6 in one call → 500.

**I3 (Important, "never a gate" broken): a person with more than 100 current programs cannot be Converted.** The person was assessed
on 101 programs in batches of 5. `Prospects.convert` then throws a ZodError
(`assessment.results: Too big: expected array to have <=100 items`, `ports/events/sales.ts:118` `.max(100)`), and the win
rolls back. `wonAssessmentOf` (`service.ts:91`) is not under a savepoint, unlike FO-9a's `duplicates` beside it
(`sales/prospects.ts` wonPayload). The same call runs in the e-sign completion (`retainers/on-signing-completed.ts:20` → `winProspect`),
so a client's signature would fail too. Any other throw inside `wonAssessmentOf` (the raw chain query, an odd stored result)
blocks the win in the same way. That breaks the row's rule that Engage, retainer and signing ignore the assessment.
Repro: 101 releases on the fake, run them 5 at a time, Engage, then Convert → rejected.

**I4 (Important, erasure): the erasure receipt undercounts the kept audit lines, and those lines still hold the cleared words.**
Through the API: answers, a run, a re-run with reason "WORDS-RERUN-REASON", an override with reason and note, a review note,
then Convert and erase through the daily job. The rows are cleared as designed. But `audit_event` still holds all three texts
(`assessment.run` `reason_after`, `assessment.overridden` `reason_after`/`note_after`, `assessment.reviewed` `note_after`,
`service.ts:229/260/273`). The receipt says "activity log lines (7 years) 5". Those 5 lines are lead.created, lead.engaged ×2,
facts_set and prospect.won. The run, override and review lines are keyed on the assessment, override or review id, and the
`activity_log` KEPT query (`api/src/front-office/erase/eraser.ts:116-127`, the `mine` set) does not list those ids. So 3 lines that
hold the person's words are neither cleared nor counted. DW14 inserts its rows without audit lines, so it cannot see this.
The `prospect.won` event (module_event) also keeps the override reason after erasure (`WonAssessment.overrides[].reason`).
Repro: the steps above, then `select action from audit_event where detail::text like '%WORDS-%'` → 3 rows. The request note counts 5.

**N1 (Nit): input the database refuses returns 500, not 400.** A NUL (`\u0000`) in an override reason, a review note, a re-run
reason or a fact value → 500 (`invalid byte sequence` / `unsupported Unicode escape`). A reason made only of `‮​` passes
the service's `trim()` check (`service.ts:247`) and is caught by the database check `fo_assessment_override_reason` → 500. So
the database holds, but the answer is a 500. The leads code's `text()` (`sales/common.ts:19`, break m4) refuses these as a 400 that names the field.

**N2 (Nit): a double-click on the first run stores several runs, with no reason.** 3 parallel `POST run` calls, no reason, on a person
never assessed → 201 ×3, and 3 `MANUAL` rows with a null reason. The "already run" check reads before the transaction (`service.ts:205`), so
the second and third are re-runs that never had to give a reason (AG-3-28 "Re-running an assessment SHALL record the reason").

**N3 (Nit): writes still work on an erased person.** After erasure, `PUT facts` → 200 and `POST run` → 201, so answers are
collected again for an erased record. `POST :aid/review` with a note on an erased run → 201, which stores new words on it.
Override on the same run → 409 ERASED (`service.ts:254`), but `review` has no such check (`service.ts:265`).

**N4 (Nit): an override on a superseded run is accepted with no effect.** Override an older run after a re-run → 201, and the badge
stays the newer run's LIKELY. Nothing tells the consultant that the override changes nothing they can see.

**N5 (Nit): fact keys are not limited to what a release asks.** 200 keys with any names, such as `junk.k0..199`, are accepted
(the call only fails because of I1), and so are object values (`{"a":[1,{"b":"c"}]}` → 200). There is no limit per person, so
anything can be stored as an "answer".

## What held

* Firm walls: firm B → 404 on every route for firm A's person, including A's run id put under B's own person's URL.
  As `xr_app` with firm B set, `fo_assessment_fact` shows 0 of A's rows and a DELETE changes 0.
* Visibility: a Case Officer on a colleague's lead → 404 for run and facts. Another person's run id under a visible person → 404.
  A `history?before=` id from another person → 400. No token → 401.
* Roles: CASE_OFFICER has view and run only. Override and review → 403 (suite DW4). READ_ONLY has view only.
* Reasons: an override or re-run without a reason, or with a blank one → 400. 2,000-character limits apply. Non-English notes are stored intact.
* Frozen rows and the erasure exception, as `xr_app` with a live, correctly matched claim on person P1:
  - another person's run → refused;
  - a forged `{"erased":true,"outcome":…}` → refused;
  - setting a null first-run reason to 'Erased.' → refused;
  - DELETE, or a change to an override label → permission denied;
  - the claim with the wrong time → refused;
  - `xr_app` cannot read `plat_data_request`, so it cannot forge the claim;
  - only the exact erased value went through.
* The prospect check (another person's prospect → 404), paginated history (limit 1-100), and no fact values in audit lines (canary) all held.
  Public controllers do not reach this code, including through dynamic imports: 13 controllers, 167 files.

Verdict: Changes on 562eacfb2b39a229fe5002560e023c8ead5580d5
## Round 2 (ecab753db0, diff 562eacfb2b..ecab753db0)
Same harness, round-1 repros re-run (`attack2.mts`); branch suite 40/0; scratch DB dropped, :4400 unused.
**Fixed and held:** I1 (7, 8 and 200 answers → 200); I2 (one run of 6 releases → 201); I3 (101 programs → Convert succeeds, payload
carries 100; a stored run with no `program` makes `wonAssessmentOf` throw, the savepoint at `sales/prospects.ts:126-128` catches it,
the win commits with `assessment` absent and `fo15b_won_assessment_failed` logged); I4 (audit lines hold only `reasonGiven`/`noteGiven`,
no typed word found after erasure; the receipt counts 9 of the 9 lines; a merged-away record's run, override and review are erased and
counted through the survivor's request); N1 (NUL, C1 control, tab-only, soft-hyphen-only, U+2028-only, Hangul filler → 400 naming the
field; a lone surrogate is stored as U+FFFD, no 500); N2 (4 parallel runs on one person → one MANUAL pair, the rest RERUN with a reason
or 400, `service.ts:236` lock); N3 (review on an erased run → 409). Round 1's "held" list still holds.
**New, all Nit:**
* **R2-N1** `words()` counts a lone combining mark (`\u0301`), U+FFFC or an unassigned U+2065 as a "visible character": an override
  reason of only that → 201 (`service.ts:53`; the DB check agrees, so no 500). Repro: override with `reason: "\u0301"` → 201.
* **R2-N2** the fact NUL check matches the JSON text, so a value holding the literal characters `\u0000` (e.g. `"C:\\u0000dir"`) is
  refused as a NUL → 400 (`service.ts` putFacts, `/\\u0000/` on `JSON.stringify`). Repro: PUT that value → 400.
* **R2-N3** runs on a merged-away record are allowed and its chain reaches downward only: merge PM into PS, POST run (no reason) on PS,
  then on PM → 201, 201: PS's chain holds two MANUAL runs of one program, neither with a reason. (Still open, called pre-existing
  by the builder: `prospect.won`'s stored payload keeps the override reason after erasure.)

Verdict: Approve on ecab753db0308ceeeb995b62d81b2a1c7a05a33b
