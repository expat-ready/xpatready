# AG1-LEAVER review, round 1 (reviewer, 13 Dec)

Head reviewed: `d13f5fc27577c5e87b67a98d47e70b71c13bcf25` (branch `claude/runtime-ag1-leaver`, base 894427dfc8). Rules: root `REVIEW.md` (it wins on severity and rounds), `rules/review-judgement-rules.md`, screen-review skill.
Risky PR (REVIEW.md §5: deactivation and permission keys, "permissions path" in the row): each Important needs a fix, or a one-line reason I accept.

**3 Important, 3 Nit, 1 Pre-existing.** Verdict: Ship after fixes (Changes). Journey score 7/10 (`journey-test-reviewer-2026-12-13.md`).

## What I ran
* `tests/check_ag1_leaver_handover.ts`: run 1 **18 PASS, 1 FAIL** (L7 fail); then 17 more runs, 19/19 each (one of those in the repo, the rest a diagnostic copy in scratch).
* `tests/check_ag1_leaver_dialog_browser.ts` on my own isolated copy :4436 (runtime range): 5/5.
* A browser walk as the Owner (Elena Marchetti, Sample) at 1440, 1024 and 720 px (about 200 % zoom of 1440): no sideways scroll, no console error. `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0.

## Findings
1. **Important: test proves nothing / possible partial move.** The core claim "a refusal anywhere moves nothing" failed once: `tests/check_ag1_leaver_handover.ts:233` FAIL, `{"lead":["e15a…"],"team":[{"user_id":"ag1l-unlicensed","role":"OFFICER"}]}`. Case 7's officer slot had moved to the receiver (U), even though the answer said "Nothing was moved" and L7 pass held. The rollback is in `api/src/platform/identity/work-handover.ts:110-121` (`SAVEPOINT` / `ROLLBACK TO SAVEPOINT`). It failed on the first (cold) run and passed on 17 runs after. I did not find the root cause. A guess to check first: Prisma's 5 s interactive-transaction timeout on a slow run, or a statement that ran outside the transaction (the M1 class in `platform/firm-scope.ts:519`). Fix: find the cause with a test that fails on it, for example a module that throws after a real database write plus a slow transaction, before the claim is trusted.
2. **Important: privacy, record named without the reader's access.** `GET …/open-work` names the leaver's lead and prospect numbers (`api/src/front-office/sales/work-handover.ts:33`) to anyone holding `agent/staff:manage`. Lead visibility is `prospect:view.all` **and** the firm setting "everyone sees all" (`sales/common.ts:66-70`; "no role sees all regardless", QA-477). So with that setting off, an Admin sees lead numbers they cannot open. The tasks port already counts such items as hidden (`tasks/handover.ts:86`). The same class shows up in the answer's `needs.why`: a booking not moved carries FO-3's OVERLAP label, which names the other booking's client (`booking/service.ts:949` → `booking/work-handover.ts:56` → the toast). Fix: name only what `visibilityOf`/`sees` lets the reader open and count the rest as hidden, as tasks do. Keep only the warning code or a neutral word ("Busy then") in `why`.
3. **Important: no way to recover on screen.** On failure the toast says "They are deactivated; hand their work over again." (`identity/work-handover.ts:121`). No screen calls `POST …/:id/hand-over`: `git grep "/hand-over" -- web/src` finds nothing, and a deactivated person's panel offers no hand-over. Stranded cases also stay out of Unassigned cases, because the inactive officer's slot is still open (`case-queue.ts:44`). "Needs a new host" also appears only in the toast, which names at most 3 items (`web/src/modules/platform/tasks/contract.ts:167`), and nowhere that lasts. This breaks the row ("1 shows 'Needs a new host'") and P-33 (the step works only through the API). Fix: a "Hand over their open work" action on a deactivated person's panel, using the same dialog and posting to `/hand-over`. It shows the remaining needs, so the not-moved bookings and the sole-host types are listed there to act on.
4. **Nit: plain words.** Booking times in the dialog and toast are in UTC ("2026-12-15 06:00 UTC", `booking/work-handover.ts:174`), not the firm's time zone as the booking screens show.
5. **Nit: wording.** The note reads "Sample ag1d-shared-ada6: Only host: choose new host", with a double colon (`booking/work-handover.ts:37`). Suggest "<type>: only host, choose a new host".
6. **Nit: house rule.** The browser test defaults to port 4812 and the PR body says "isolated copy :4812". That port is outside the runtime range 4430–4439 (`WAY-OF-WORKING.md:18`). Fix: default 4431.
7. **Pre-existing: focus lost.** After Escape closes the Deactivate dialog, focus goes to `<body>` (still `pointer-events: none` under the open panel), not back to the Deactivate button (WCAG 2.4.3; same on every width). The dialog shell is unchanged by this diff. For a later row.

Checked and fine:
* The firm wall on every port query (`firmScope`).
* Receivers chosen by key, never by role name (`workReceivers`, `DUTY_KEYS`). The receiver row is held `FOR SHARE`. Leads are locked before the move.
* The lead representative goes only to a licensed person (`cannotRepresent`), else the default, else "Needs a lead representative".
* Bookings move only to a host of the type who is free by FO-3's own check, and are never cancelled. Lock order matches the existing booking paths (booking, then hosts).
* The failure log carries only the error's class name (`work_handover_failed`, no id or name).
* A bad or unentitled `to` is a 422 before the savepoint, as PF-29e. `work` and `tasks` together are refused.
* The dialog pre-selects the suggestion with the reason, and keyboard and axe pass.

## Questions (left out or unclear; for the Lead's X-row)
* A lead-sharing rotation whose only member was the leaver becomes "every eligible person" (`sales/work-handover.ts:52`). That quietly widens routing. Intended?
* On "skip", the lead representative still moves to the firm's default representative (`team-handover.ts:69`). It does not go to Unassigned. Intended reading of AG-1-50?
* A moved booking is a reschedule, so the client gets a "rescheduled" email for a host change (PR body). Does the founder accept that wording?

## D1–D20 (staff screen; D17 and D20 simulated only)
D1 concept fit 3/5 (row met except finding 3) · D2 flow 4 · D3 words 3 (findings 4-5) · D4 feedback 3 (toast only) · D5 errors and recovery 2 (finding 3) · D6 data correctness 3 (finding 1) · D7 permissions 3 (finding 2) · D8 privacy 3 (finding 2) · D9 accessibility 4 (axe 0 serious; finding 7 pre-existing) · D10 screen sizes 5 (1440/1024/720/375, no sideways scroll) · D11 speed 4 (not timed against budgets) · D12 visual 4 (screenshots) · D13 consistency 4 · D14 code quality 4 · D15 tests 3 (finding 1) · D16 concurrency 4 (locks) · D17 user-tested: simulated only · D18 audit 5 (one line per record) · D19 end-to-end 3 (finding 3) · D20 wow: simulated only.
BIC-01–BIC-20 (EXPERIENCE.md §6): N/A, this is a platform staff dialog, not a case-side screen. The "From <name>" tag on Unassigned cases was seen in AG1D-3.

## What I could not check
A real screen reader. An intended user's unaided walk (D17/D20 stay with the founder). The root cause of finding 1. Main's dialog for finding 7 (inferred from the unchanged shell).

Reviewer: Changes d13f5fc27577c5e87b67a98d47e70b71c13bcf25

# Round 2 (diff only: `git diff d13f5fc275..d7c7618114`)

**0 Important, 2 Nit, 0 Pre-existing** (new in this diff; round-1 items are referred to by number). Verdict: Ship (Approve).

## What I ran at d7c7618
* `check_ag1_leaver_handover.ts` twice: 24/24 both times. That includes L1 privacy, L4 (break F5), L6 (break F1) and L7 (break F4).
* `check_ag1_leaver_dialog_browser.ts` on my isolated copy :4436 with `JOURNEY_STRICT=1`: 6/6, including AG1D-5 ("Still with <name>" and "Hand over their work").

## Round-1 Important findings (risky PR: each fixed, or resolved with a reason)
* **Finding 1: resolved, reason accepted.** The builder says the one failing run overlapped its own mutation run in this same working tree, with the savepoint rollback removed for about 2 minutes. Two things support that. The scratch folder I shared held the builder's `wh.bak` (a copy of work-handover.ts). The mutation gives exactly the result I saw. Since then I have had 19 passing runs in round 1 and 2 more here. Not a product cause.
* **Finding 2: fixed, at the root cause.** Open-work now gives counts only for leads, prospects and cases (`sales/work-handover.ts`, `first: []`; `team-handover.ts`). A booking that stays now reads neutral words ("they have another booking then"), never FO-3's label that names a client (`booking/service.ts:913-915`). L1 privacy proves both.
* **Finding 3: fixed.** A deactivated person's panel lists "Still with <name>" with "Hand over their work". That opens the same dialog in a `later` mode, posting to `POST …/hand-over` (`person-panel.tsx`, `deactivate-dialog.tsx` `LeftWork`). A later module failure now answers "Nothing was moved" instead of a 500 (`identity/work-handover.ts:147`, `keepLockOut` true). Bookings no one was free for stay listed on the panel until handed over (AG1D-5).
* Nit 5 fixed ("<type> (Only host: choose new host)"). Nit 6 fixed (:4436). Nit 4 left as is, with a reason (UTC is said explicitly). Finding 7 stays Pre-existing.

## New in this diff
8. **Nit: missing key check on a rotation replacement** (`api/src/front-office/sales/work-handover.ts:56`). When the leaver is the only person in a rotation, the new owner takes their place. The new owner's lead keys are checked only if the leaver also had open leads (`neededKeys` counts only kinds with count > 0). So someone who cannot work leads can be written into a rotation, which the rule's own save path refuses ("Someone here cannot work leads", `assignment/rules.ts:55`). At placement it gives no one (`place.ts`, `eligible` filter), so the effect is the same as Unassigned, but the answer does not say so. Fix: replace only when `to` passes `eligible`; else keep the rotation as skipped and name it.
9. **Nit: deactivation words in "later" mode** (`web/src/modules/platform/tasks/deactivate-dialog.tsx:95`, `:99`). If nothing is left by the time the dialog reads, the footer shows a "Deactivate <name>" button. The read-error notice also says "Try again before you deactivate." Fix: in `later`, say "Nothing is left with <name>" with Close, and "Try again." on error.

## Questions (answered in the PR body; for the tech lead, not blocking)
* Breaker F3: a refused receiver refuses the whole deactivation.
* Breaker F6: a booking moves only to someone who already hosts its type.
* Round-1 question 2: on skip, the lead representative goes to the default representative.
* Round-1 question 3: a host change sends the client the "rescheduled" email.
* Question 4: no index on `audit_event.entity_key` for "From <name>".
The recommendations given are reasonable. They are product or tech-lead choices, not defects in this diff.

Journey score, round 2: 8.5/10. Error recovery ½→1, feedback ½→1, correct data ½→1, plain words still ½ (UTC, nit 9), speed still ½ (not timed).

Reviewer: Approve d7c7618114f580ec70a3b41e34ce4691a1dab076

## Diff-only re-review 0576c60 (diff beb7ef2..0576c60, REVIEW.md round after Approve, P-293)
0 Important, 0 Nit, 0 Pre-existing.

Scope: `prototype/studio/api/src/front-office/sales/work-handover.ts:43-49` and the PR body file only.
- The lead and prospect audit writes now use their literal `entity`, `before` and `after` instead of a helper. They are the same as before: action `fo.lead.handover` / `fo.prospect.handover` (the template gave the same strings), entity `fo_lead` / `fo_prospect`, entityKey the row id, the same summary text in both branches (`said()`), detail `{from, fromName, to}`, before `{ownerStaffId: leaverId}`, after `{ownerStaffId: to}`. They are written in the same order (leads first, then prospects). Nothing else in the file changed.
- The writes share one `detail` object. That is safe: `audit-event.ts` (in the `record` write) spreads `e.detail` into a new object and never changes it.
- Checks run on 0576c60: `tests/check_case_feed.ts` 42/42; `product/tools/static-sweeps.mjs --base 894427dfc` exit 0 (21 PASS).
- The PR body's new "CI fix after ready" section matches the diff.

Reviewer: Approve 0576c60710dba4e454bf319db386f4f77871e61c

## Diff-only re-review 0f18b0a (diff 3a9a241..0f18b0a, REVIEW.md round after Approve, P-293)
0 Important, 0 Nit, 0 Pre-existing.

Scope: `studio/ports/contracts/work-handover-port.contract.ts` (new), `studio/ports/work-handover.ts:45-71`, `studio/tests/check_ag1_leaver_handover.ts:47-53,324-362`, and the PR body file. Why it changed: CI `fast` failed on 3a9a241 because PF-0c (one shared contract per port with a real adapter, `tools/check-port-contracts.mjs`) found no contract for WorkHandoverPort.
- **The contract follows the port file and adds no new rule.** Each of the six cases comes from `ports/work-handover.ts`:
  - kind and keys: `:21-24`.
  - `open` returns a count, and 0 for someone with no work: `:25`.
  - `apply` runs inside the caller's transaction, and a failure moves nothing: `:3-4`, `:27`.
  - skip sends work to Unassigned: `:8`.
  - `prepare` never throws: `:29-31`.
  - The "to a person: none unassigned" case is the opposite of `:8`. The skip case allows `unassigned` 0 with the work left in `needs`, as `:16-18` allows. That fits bookings (`booking/work-handover.ts` header).
- **It would catch a broken adapter.** The "to a person" case and the rollback case both require `moved >= 1`. So an adapter that moves nothing cannot pass either case by default. The rollback case checks that the count is back where it started after a thrown transaction. The `prepare` case returns early for adapters with no `prepare`, which the port allows ("when there is one"). Only bookings has a `prepare`, and it is exercised.
- **The harness is honest.** Each real case seeds a fresh leaver and a fresh receiver. The bookings seed makes the receiver a co-host of a new type and gives them hours all week. Because the bookings "to a person" and rollback cases passed with `moved >= 1`, the booking really moved through `handOverHost`. The registry assertion pins `leads`, `tasks` and `cases` to the handlers named in the test. `bookings` is built by a factory, so it runs through the registry.
- **The fake stays faithful.** Work is now counted per leaver. The move is held in `pendingTransaction` and happens only when the transaction commits. Any other `tx` (the real Prisma transaction in L7) moves at once, as before. L7's `fail` throws before any move, and `applied` is still recorded. L7's checks all pass. The fake and `pendingTransaction` are used only by this test (grep). For the fake, the harness's `nobody` empties a new id through the fake's own skip. That is honest, because `open` reads 0 only once that has been applied.
- **Checks run on 0f18b0a:**
  - `node tools/check-port-contracts.mjs`: exit 0, WorkHandoverPort ×6, 0 problems.
  - `tests/check_ag1_leaver_handover.ts`: 94 PASS, 0 FAIL, exit 0.
  - The two mutations in the PR body were checked by reading the code, not run: a fake that moves at once fails the rollback case (after 0 ≠ before 2), and a task handler that reports work as unassigned fails "none unassigned".
- The PR body's "Second CI fix" section matches the diff.

Reviewer: Approve 0f18b0a8532ff3f4f98c61ccebfe86c3e2ed81ed

## Diff-only re-review dff674f (diff f2620bc..dff674f, REVIEW.md round after Approve, P-293)
0 Important, 0 Nit, 0 Pre-existing.

Scope: `studio/tests/check_csw3_firm_scope.ts:1272,1289-1291`, `studio/tests/check_ag1_leaver_handover.ts:101-113,324-335`, and the PR body file. Why it changed: pr-suites part 16 failed on f2620bc. The CS-W3 census (every case-side file that queries a case table must be on ALLOW, PROVEN or SETS_FIRM) found this PR's new `api/src/team-handover.ts` on no list. This is a root-cause fix: the file is now listed. It is not a symptom fix, because no count was raised without a file behind it.
- **PROVEN is the right list.** The census puts a file on PROVEN only if it has no start-up, timer or queue entry (`NO_ENTRY`, `check_csw3_firm_scope.ts:1278`) and its reads are proven firm-scoped. A grep of `team-handover.ts` for the `NO_ENTRY` pattern finds nothing. Its only top-level act is `registerWorkHandover`, imported at start-up by `features/work-handover.ts:9`. That adds the handler to the registry and runs no query. SETS_FIRM would be wrong, because the file never sets a firm. It runs on its caller's transaction and in its caller's firm.
- **The reason is true.**
  - **Callers.** The handler runs only through `platform/identity/work-handover.ts`. Its `open` and `sharedCases` run from `openWork` (GET `…/:id/open-work`). Its `apply` runs from `applyWork`, which has two callers: PF-6's deactivate (`platform/identity/service.ts:408`) and the later POST `…/:id/hand-over`. All three are staff routes behind `@PermissionKeys("agent/staff:manage")`, run with `s.firmId`/`actor.firmId`. The system console's deactivate (`system-identity/staff.ts:212`) does not call `applyWork` (grep).
  - **Reads.** Every case read names that firm: `slotsOf` (`team-handover.ts:31`) and `sharedCases` (`:50`) filter on `c.firm_id = firmScope(firmId)`, and `caseIdOf` reads staff through `firmScope`.
  - **Writes.** The `update` and `findFirst`/`create` in `apply` use only `s.id`/`s.case_id` from the locked `slotsOf` read. So "the rows it changes come from that read" holds.
- **Only counts and lists changed, and nothing is weaker.** The PROVEN entry is added (`:1272`). The census total moves 71→72 and PROVEN 59→60 (`:1289-1291`), with the history text extended. ALLOW is still 0, SETS_FIRM still 12, the no-duplicates check is unchanged, and the `NO_ENTRY`/`withFirm` checks are unchanged.
- **L10 is a fair check.** `caseWith` now takes a firm. The default is FA/`sample-firm`, so every earlier call seeds exactly as before. L10 plants the leaver's case-side id on one case in their own firm and one in another firm (FB, the first other `platform_firm`). It then asserts four things:
  - the read counts 1 case;
  - deactivation answers 200;
  - the other firm's slot is still there;
  - their own firm's slot moved to the colleague.

  The other firm's case is seeded with `session_replication_role = replica`, so it exists whatever the walls do. That means both "not counted" and "not touched" are real results.
- **The PR body is honest.** It says that removing the code's firm filter still passes L10 (95/0), because the database's firm walls hide the other firm's case from a request in firm scope. So it claims the outcome, not that one filter. The PROVEN reason says the same: it cites L10 for "neither counted nor touched". I read this mutation and did not run it. Nothing in the code depends on the filter alone. The "Third CI fix" section matches the diff.
- **Run on dff674f:** `tests/check_ag1_leaver_handover.ts`: 95 PASS, 0 FAIL, exit 0. The CS-W3 suite was not run here, as instructed (it needs an isolated copy). The PR body reports 165/165.

Verdict: Approve dff674f75d964132288d0dd9284da9ba555fc7b5

## Diff-only re-review b24e719 (diff 8d6d107..b24e719, REVIEW.md round after Approve, P-293)
0 Important, 1 Nit, 0 Pre-existing.

Scope: `studio/tests/check_pf6_staff_browser.ts:71-73`, `studio/tests/journeys/j_75.ts:148,152-153`, and the PR body file. Why it changed: pr-suites part 1 failed on f2620bc at PF-6 BR-6. This is a root-cause fix to the test, not a symptom fix. The dialog (`deactivate-dialog.tsx`) now shows `data-act-confirm` only for a person with no open work; otherwise it shows `data-handover-unassign` and `data-handover-confirm`. The Owner (R) has open work, so the old locator could never appear.
- **`act` picks the right button in every call.** I read all five `act()` calls.
  - `:115` (`sign-out-everywhere`), `:125` and `:205` (`reactivate`) open `person-panel.tsx:27`'s confirm dialog. It has only `data-act-confirm`, and the deactivate dialog is not open at the same time.
  - `:119` (X, deactivate with an empty reason) and `:224` (R, BR-6) open the deactivate dialog. That dialog draws exactly one of the two buttons, never both (`some ? … : later ? null : …`), so `.first()` has only one match.
  - **Loading race.** While the dialog is still reading, a disabled `data-act-confirm` is drawn. `act` fills `data-act-reason` first, and that field is drawn only once the read is done (`d && !later`), so the click always comes after the final button is shown. Playwright also re-resolves a locator whose element is detached.
- **The check is not weaker.** "Deactivate and leave them unassigned" sends the same `reason` with `work: "skip"`. That is the plain deactivation for a person with work, and it gives no picker error on the client (`how === "unassign"`). The server's BR-6 refusal is shown in `data-act-error` (`err.all`, since it is not a `work`/`tasks` field error). The assertion is still the exact SA-6-44 words plus `status = ACTIVE`. `:119`'s empty-reason case gets the same server words on either button. `:121`'s direct `data-act-confirm` click on X (no work) is unchanged.
- **J-75's new words match the code.**
  - The dialog's count reads `${name} has ${d.count} open items.`.
  - With a receiver chosen, `fillWork` gives `` `${workWords(n)} moved to ${owner}.` `` = "3 open items moved to <Case Manager>.". Here n = moved + unassigned, which is 3 for a leaver who holds only the 3 tasks, as the My Tasks check (`tHas === 3`) agrees.
  - The new label's "Hand over and deactivate" is the button's text.
  - The DB checks (`tHas`, `DEACTIVATED`) are unchanged.
- **The PR body is accurate.** The "Fourth CI fix" section matches the diff and the dialog's rule. Browser suites were not run here, as instructed; the PR body reports PF-6 93/93, J-75 12/12, J-5 41/41 on isolated copies. `j_5.ts:93` still clicks `data-act-confirm`, which is consistent with "J-5 unchanged" if its person has no open work, and the reported 41/41 agrees.

Nit 1 (stale comment, wording): `studio/tests/journeys/j_75.ts:13`, the header still says "… 3 open tasks moved to <Case Manager>", while W8 now checks "open items". Fix: change it to "3 open items moved to <Case Manager>" in a later touch. This does not block.

Verdict: Approve b24e719462a30f90cd902908e3903b66743a2d45

## Diff-only re-review 7dfd65f (diff 82b606a..7dfd65f, REVIEW.md round after Approve, P-293)
0 Important, 1 Nit, 0 Pre-existing.

Scope: `studio/api/src/platform/identity/work-handover.ts:21,32-33,179-185`, `studio/tests/journeys/j_75.ts:12-13`, and the PR body file. Why it changed: pr-suites part 13 failed on 82b606a. `check_pf28_inputs.ts` (PF-28, every door checks its input) found two problems. (a) The later hand-over body reached no zod parse. (b) Its "missing" probe answered 404, because the service looked the person up before it checked the body. This is a root-cause fix, not a symptom fix: the route now parses the body at the door. No allow-list entry or count was changed.
- **The order is right: id, then body, then service.** `idParam(id, "staff member")` gives the same 404 words as the service's `notInFirm("staff member")`. Next, `parseInput(HandOverBody, b ?? {})` runs before any read. Then the service runs. `@PermissionKeys("agent/staff:manage")` is unchanged.
- **The service is unchanged.** The diff does not touch it. It still checks the firm lock, that the person is in the firm, that they are DEACTIVATED (409), and who may receive the work (in the firm, active, holding the keys) through `prepareWork`/`applyWork`. Its own extra-field check (`:154-157`) can no longer be reached from this route, but it is kept and is harmless.
- **I probed the schema (zod 4, the repo's copy).**
  - `{}`, `{work:5}`, `{work:"x"}` and `{work:{to:5}}` each give one issue on `work`, in the words "Choose a colleague, or leave their work unassigned.". That is break F8 (plain words, never zod's default), so F8 is kept.
  - `{work:"skip",reason:"x"}` gives `unrecognized_keys`, and `fieldsOf` turns it into `fields.reason = "This field is not allowed here."`. So the strict body still names the extra field (break R2-3).
  - Arrays, strings and `null` give a 422 on `body`.
  - `{work:"skip"}` and `{work:{to:<uuid>}}` pass.
- **What the route now answers differently.**
  - **Extra field.** It was title "Nothing changed", detail "This request takes only work.", and the words "Not a field of this request.". It is now PF-28's shared "Check the details" with "This field is not allowed here.". It is still 422 and still on that field.
  - **Missing `work` on an active person.** It was 409 and is now 422, because the body is checked before any read, as PF-28 asks.
  - **L7.** It asserts only `status === 422 && fields.reason`, so it still holds. I ran it on 7dfd65f: `tests/check_ag1_leaver_handover.ts` gave 95 PASS, 0 FAIL.
  - **The dialog.** `deactivate-dialog.tsx:74-82` sends only `{ work: "skip" }` or `{ work: { to } }`, where `to` is a listed receiver's id. Its `f.field("work")` path therefore sees the same `work` refusals as before. `person-panel.tsx:118` passes the body through unchanged. Nothing it depends on changed.
- **`HandOverBody` matches `WorkChoice` in what it accepts:** "skip", or a strict `{ to: <uuid> }`. The service re-parses with `WorkChoice`, which lowercases the id. The one difference is Nit 1 below.
- **J-75's header matches the dialog.** It now reads "Hand all open work to" (`deactivate-dialog.tsx:119`), "Hand over and deactivate" (`:97`) and "3 open items moved to" (W8's check at `:152-153`). This closes Nit 1 of the b24e719 review.
- **The PR body is accurate.** The "Fifth CI fix" section matches the diff: the failure lines, `idParam` then `parseInput` before any read, and the service's checks unchanged. It does not mention that the extra-field answer's title and words changed to PF-28's shared ones. That is harmless, because the field and the status are the same. PF-28 52/52 and the dialog check 6/6 were not run here, as instructed.

Nit 1 (inconsistent schema, plain words): `studio/api/src/platform/identity/work-handover.ts:33`. `HandOverBody`'s inner `z.string().regex(UUID)` has no message, while `WorkChoice` (`:31`) has "Choose a member of your firm". So `{work:{to:"nope"}}` answers on `fields["work.to"]` with the generic "This is not in the expected format." instead of a plain `work` refusal. That is not zod's default, and the dialog can never send it. Fix: build the body as `z.strictObject({ work: WorkChoice }, …)` with the F8 words on the union, or give the regex the same message. This does not block.

Verdict: Approve 7dfd65f8174ee3fad437e54dd340925bd4f72de8

## Diff-only re-review 92fa3a57fd (merge of origin/main into 0cb73ff, REVIEW.md round after Approve, P-293)
0 Important, 0 Nit, 0 Pre-existing.

Scope: the conflict resolution in `studio/tests/check_csw3_firm_scope.ts` only. I read `git diff 0cb73ff 92fa3a57fd` and `git diff 92fa3a57fd^2 92fa3a57fd` (main's side) for that file.
- **Main's side (`92fa3a57fd^2..92fa3a57fd`)** adds only this PR's work: the `"team-handover"` PROVEN entry (`:1278`), with the same words as at 0cb73ff, and the two census checks (`:1295-1297`). Those checks now expect `now.length === 73`, `proven.length === 60` and `setsFirm.length === 13`, and their descriptions name both "72 with AG11-DOCCHASE's document chase, 73 with AG1-LEAVER's team-handover" and "13 SETS_FIRM with AG11-DOCCHASE's document chase, 60 PROVEN with AG1-LEAVER's team-handover". The sums add up: main had 72 = 59 PROVEN + 13 SETS_FIRM + 0 ALLOW, and this PR adds one PROVEN file.
- **This PR's side (`0cb73ff..92fa3a57fd`)** brings in main's work unchanged: the `"documents/chase"` SETS_FIRM entry (AG11-DOCCHASE), and QA1076-DOOR's three lookups. Those are the `FNS` list, the DW8 count of nine with the owned-function string and the column SELECTs, and the new `kids` policy check. The resolution changes none of them.
- **Nothing of main was reverted.** `git diff 92fa3a57fd^2 92fa3a57fd --stat` is byte-identical to the PR's own `git diff 92fa3a57fd^2...0cb73ff --stat`: the same 38 files, 2022 insertions and 79 deletions.
- **Results.** The builder reports CS-W3 166/166 on an isolated copy, AG1 server test 95 PASS 0 FAIL, and static sweeps, port contracts and graph exit 0. I did not rerun them, as instructed. The arithmetic above matches a green CS-W3.

Verdict: Approve 92fa3a57fdaea9fb32604e71bb6d7e2e2524570f
