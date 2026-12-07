runtime: QA-863 — j_10 W2/W3 walk path values match the current router (test-only); 3 by-design lines wait for the tech lead

**QA-863 (Lead 45, from nightly 47732223162; the QA-882..884 row), runtime lane.** Test-only: `tests/journeys/j_10.ts` only. No product code, no schema, no migration, no shared contract. Live AI off, US$0, no priced button.

## Explainer
What changed: j_10 (R1.10, checking every input) sends a wrong or random value in some path keys, so its probes hit "not found" before the door reads the body, and the walk counted those as failures. The walk now uses real Sample values for those keys:
* A firm switch's name, our console's switch and setting keys, the step position, the money party kind (`person`), a well-shaped but unknown signing link, and a Sample banner. This is the W2 walk side written at b84e886768 and held back by Lead 38's split on #5339, brought back unchanged.
* New since then: a Sample entry in ExpatReady's own template catalogue (`sample.j10.library`, LIBRARY, email), seeded before the row counts like the banner. A fresh copy's catalogue is empty, so before this every system-template key was the one 404 (QA-884's fix). The calendar connect provider is now `google` (FO-3s5's shown provider), not a random word.
* W2 wrong-type probe (also from b84e886768): a field sent as `{"pf28":1}` is sent again as a number when the answer names only `<field>.<inner>` (as before), and now also when the answer is a field error that does not name the field, or a 404. A free-form record takes `{"pf28":1}` as valid (a saved view's filter, a custom field's values), so the object probe proved nothing there. The number probe must still be a field error **naming the field**, so a door that never names it still fails. The walk does not log which routes used the retry. The routes it was written for are `platform/saved-views` and `platform/custom-fields/values/:kind/:id`.
* W3 path keys: the Sample banner's id and a step's position keep the malformed-id probe (exactly 404), not the string-key over-long probe (review I1).
* W3: the calendar and mailbox provider returns hold each query key up to 4,096 by design (`front-office/calendar/routes.ts:63`, `platform/messages/mailbox/routes.ts:31`: a provider's state and code), so their over-long value is 4,097. Every other query key stays at 2,000.

Why: QA-863. The nightly's "platform … 84 not as ruled on 21 routes" and "money … 7 not as ruled" came from these path values, not from the product.
What could break: nothing in the app. j_10 now seeds one catalogue row and one banner in its own isolated database (W4 counts are taken after the seeds). The allow-list and its ceiling are **not** touched.

## Plan
1. Read the nightly's failing lines. 2. Bring back b84e886768's W2 walk side. 3. Run j_10 on a fresh isolated copy, list every remaining line in full (detail not cut at 260 characters, locally only). 4. Fix each wrong path value against the current router. 5. Any line that is not a walk fault goes to the tech lead.

## Done when; stop after 3 tries on any step
* **j_10 passes twice on main** (W2 platform, money, sales and W3 green; W4 unchanged). Not reached yet: it waits on Question 1 below.
* Walk side pass: W2 money 0 not as ruled (was 7); W2 front-office sales 0 (was 1); W3 over-long 0 (was 3 here, 18 locally with the provider returns); W2 platform 3 (was 84), all three the by-design lines in Question 1.

Mutation: the walk's own before/after on fresh isolated copies. Without the new values (runs 1-2 on 21a9f7b848, b84e886768's keys only) W2 platform failed on the system-template draft and publish doors (12 probes) and W2 sales on calendar connect; W3 failed on 13 calendar-callback keys. With them (run 4) those lines are gone. The W4 control (a stored row is caught) still passes.

## Checks and results
* j_10 on fresh isolated copies (`isolated.sh j10 4410 start --ttl 60 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`), started and stopped around each run:
  * run 1 on 21a9f7b848 (b84e886768's keys only): 17 PASS, 4 FAIL, exit 1.
  * run 3 on 1454ac38fa (+ catalogue, provider, calendar return): 19 PASS, 2 FAIL, exit 1 (mailbox return's 4,096 keys).
  * run 4 on 6a7afdcbb4 (+ mailbox return): **20 PASS, 1 FAIL, exit 1**. The one FAIL is W2 platform, 3 of 876 probes: `POST /api/system/erasure/requests/:id/cancel missing → 404`, `POST /api/system/staff/:id/resend-invite missing → 404`, `POST /api/system/staff/:id/cancel-invite missing → 404` (Question 1).
* run 5 on 0588623821 (review I1 fix): **20 PASS, 1 FAIL, exit 1**, the same three lines (W2 platform 3 of 878 probes; the banner and step-position doors pass the exact-404 malformed-id probe).
* `run-suites.sh --changed origin/main..HEAD` chose 35 suites, nearly all only through walk-plan.mjs. My 15-minute cap stopped it (exit 124) before it reported, so it is not counted. The three that read j_10 itself: `check_walk_plan.ts` 19/19 exit 0, `check_launch_options.ts` 30/30 exit 0, `check_journey_recording.ts` 18/18 exit 0. The PR's GitHub check runs the rest.
* `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base 413 (no rise).
* `npx eslint tests/journeys/j_10.ts`: exit 0.
* Walk by screens: none. Test-only; no screen changes (W1, the one screen step, still passes).

Duplicate check: searched BACKLOG*.md (QA-863, QA-N6, j_10), qa/BUGS.md (QA-863, QA-882..884), the open PRs (j_10, QA-863, walk: #5578, #5483, #5479 are other capabilities) and main's j_10 history (f65b592ef0, b84e886768, 2bd296362a); found QA-863's own held walk side at b84e886768, brought back here; none other.
Docs read: none (no new library API)
Card unchanged: yes (test-only).

On the demo: nothing changes. The nightly's walks batch 1 runs j_10.
Cost: US$0.

## Questions
**Question 1 for the tech lead (blocks "j_10 passes twice on main"): three by-design `missing` lines.** On `POST /api/system/erasure/requests/:id/cancel` (NoteBody, note optional: `platform/erasure/service.ts:47-48`, read at :119) and on `POST /api/system/staff/:id/resend-invite` and `…/cancel-invite` (ReasonBody, reason optional: `platform/system-identity/staff.ts:44,52`), `{}` is a valid body. So the sweep's random id honestly answers 404 after the body is read. That is the same shape Lead 28 ruled by design for end-sessions and reactivate on #3487. An unknown field, a wrong type and a malformed id are still refused first. These are not product denial gaps and not wrong walk paths. They are question 1 from #5339, still not ruled.
Recommendation: rule them by design. Then add the three lines to `tests/pf28-allow-list.json` exceptions (the wording at b84e886768) and raise `EXCEPTIONS_CEILING` in `tests/check_pf28_inputs.ts` from 37 to 40, in this PR or a follow-up. I did not make that change: it widens a reviewed allow-list and its ceiling, which only the tech lead rules on. Without it, j_10 stays red on W2 platform alone.

## Review
Round 1 (Opus reviewer, 629efc1352): **Changes**, 2 Important, 2 Nit, 0 Pre-existing (`qa/reviews/claude-runtime-qa863-walk-paths.review.md`).
* I1 (banner id and step position lost the exact-404 malformed-id probe): fixed in 0588623821 (`RECORD_KEYS`); run 5 green on those doors.
* I2 (the widened wrong-type fallback not stated): fixed in this body (Explainer, "W2 wrong-type probe").
* N1 (W4 counts rows, so it would not see a probe that updates the seeded banner or a switch through a real key): accepted as a Nit, no change. Every body probe here is refused before the service writes (unknown, missing, wrong type, 1 MB), and W4's 500 line still holds. An update-level check belongs in a follow-up if the tech lead wants one.
* N2 (placeholders left in the body): fixed in this body.
Round 2 (diff only since 629efc1352): **Approve**, all four findings closed, nothing new.
Reviewer: Approve 736be665f3fdc7653a530f73b63bb9d83568fd4d
(staged for the Lead to post, P-911; every commit after 736be665f3 is records only: the review file and this body)
