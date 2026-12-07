# Review: QA-863, j_10 walk path values (round 1)

Reviewed: commit 629efc1352e10a4b4a974773a60895ec5fefbb75, diff only (`git diff origin/main...629efc1352 -- studio/tests/journeys/j_10.ts`), against root `REVIEW.md`. Test-only, not a risky PR (§5). Line numbers below are j_10.ts at 629efc1352. The PR body draft (`claude-runtime-qa863-walk-paths.pr-body.md`, at 44d53821f7) was checked against the diff.

**2 Important, 2 Nit, 0 Pre-existing**

## What was checked and holds
* **Each new path value matches the router or service.**
  * `:switchName` = `escalation`: `FIRM_SWITCHES` in `case-deadlines/at-risk.ts:48-51`. The name is checked before the body at `features/case-at-risk.ts:46`.
  * `:systemSwitchKey` = `platform.data-erasure`: `platform/switches/service.ts:15`. KEY is tested before the body (:45).
  * `:settingKey` = `staff.auto_logout`: the PF-115 registry key. `isKey` is checked before the body at `platform-settings/service.ts:163`.
  * `:position` = `1`: `automation/recipes/routes.ts:20` takes 1 to 20.
  * `:partyKind` = `person`: `client-money/reports/common.ts:18`.
  * `:signToken` has the `TOKEN_SHAPE` shape: `front-office/signing/door.ts:44`.
  * `:bannerId` is a UUID. A malformed one is a 404 first, at `banner/service.ts:163`.
  * `:systemTemplateKey`: a catalogue row. An unknown key is a 404 before the body (`platform-templates/service.ts:133,192-196`). The insert's columns and enums match `prisma/schema/platform-templates-catalogue.prisma:27-49`.
  * `:calendarProvider` = `google`: `front-office/calendar/routes.ts:65`.
* **The 4,097 query length for the two provider returns.** Both schemas use `z.string().max(4096)` (`calendar/routes.ts:63`, `mailbox/routes.ts:31`). The `PROVIDER_RETURN` regex matches only those two exact paths, and every other query key stays at 2,000. This does not loosen W3: 4,097 is the first length the schema refuses.
* **The W4 row-count check stays sharp.** Both seeds (j_10.ts:374, :377) run before `before = rows()` and its settle loop. The seeds go into `plat_banner` and `plat_template_catalogue`, and both tables are still counted (the `rows()` filter at :365). The control row's window (402 to 403 days) comes after the seed's (400 to 401), and the control check still runs.
* **The wrong-type retry (:464) hides nothing I can find.** The retried answer must still name `f` (`fieldError(t, f)`), so the probe cannot pass without the field being named. The only class it could hide is a field that accepts an object but refuses a number. Such a field is object-typed, and for it a number is the right wrong type.
* **Mailbox and calendar wiring.** The `keyOf` routing for each new key is scoped by path prefix and does not collide with `:kind` (logo) or `:key` (firm templates).

## Findings

**I1. Important: a record id is moved into the string-key branch, which loosens the malformed-id check** (bug class: weakened check). Fixes the root cause of the 404s, but adds this.
`j_10.ts:507`. `REAL[keyOf(d.path, prm)] !== undefined` decides whether a path key is a string key. Because `:bannerId` and `:position` now have REAL values, `PATCH /api/system/banners/:id`, `POST /api/system/banners/:id/end` and `PATCH …/recipes/:key/steps/:position` drop out of the id probe.
* Before this change, those routes got the id probe: `not-a-uuid` had to be exactly 404, it counted in `probed`, and the allow-list named it `id:id`.
* Now they only get the 600-character probe, which accepts 404, 410 or any field error.
* So a banner door that answered a malformed id with 422 or 410 would now pass. Today the product answers 404 (`banner/service.ts:163`), so no fault is hidden yet, but the brief's rule is that nothing is loosened.

Fix: decide string keys by a named set, not by "has a REAL value". For example, keep `:bannerId` (and `:position`) in the id branch with `&& ![":bannerId", ":position"].includes(keyOf(d.path, prm))`, or skip UUID-valued REAL entries. Then the id probe still sends `not-a-uuid` → 404 for them.

**I2. Important: the PR body does not mention a change to a check's rule** (bug class: claim not stated or proved).
* `j_10.ts:462-464` widens when the wrong-type probe falls back to a number: on a field error that does not name `f`, or on a 404.
* The PR body's Explainer lists only path values, seeds and the W3 length. Its mutation evidence covers only those values, and "brought back unchanged" does not tell the tech lead that a probe rule changed.

Fix: add one line to the Explainer saying what the fallback is, why (free-form record fields such as a saved view's filter or custom-field values accept `{pf28: 1}`), and that the retried answer must still name the field. Name which routes' fields took the retry in run 4, from the walk's own output.

**N1. Nit: W4 is not checked for updates made through the new real keys** (bug class: blind spot in the count check).
The new real keys (system switch, firm switch, platform setting, seeded banner) let a wrongly accepted probe act by an update. A row count does not show an update, and the operator's `plat_system_audit` lines are excluded. B3 m1 added state checks for the seed booking for exactly this reason (:543-551). W2's never-2xx rule covers it today, so this does not block. Suggested fix: compare the seeded banner's `version` and `plat_switch_list()` before and after, as the booking's state is compared.

**N2. Nit: the PR body draft still has placeholders** (bug class: unfilled evidence).
`RESULT_SUITES`, `RESULT_GRAPH`, `RESULT_ANY` and `REVIEWER_LINE` are not filled in. Fill them before the PR opens.

## Questions (left-out work, P-582)
* **The three by-design `missing → 404` lines** (erasure cancel, staff resend-invite and cancel-invite) are correctly left to the tech lead (PR Question 1). The allow-list and `EXCEPTIONS_CEILING` are untouched in this diff, as claimed. "j_10 passes twice on main" is not reached until that is ruled.
* **j_10 was not re-run by this reviewer.** Pass counts (20 PASS, 1 FAIL at 6a7afdcbb4) are the builder's local evidence. 6a7afdcbb4..629efc1352 changes one comment line (the header), so that evidence applies to the reviewed commit's code. Journey-test score (reviewer role): not scored, because this is a test-only diff with no screen and the brief allows writing only this file.

Verdict: Changes 629efc1352e10a4b4a974773a60895ec5fefbb75

# Round 2 (diff only: `git diff 629efc1352..736be665f3`)

**0 Important, 0 Nit, 0 Pre-existing** (new in this diff)

* **I1: fixed** in 0588623821 (`j_10.ts:409`, `:507-510`). `RECORD_KEYS` holds `:bannerId` and `:position`, and both are compared after `keyOf` mapping. For banners, `keyOf(path, ":id")` gives `:bannerId`; for the step, it gives `:position`. So those keys skip the string-key branch and get the id probe again: `fill(d.path, prm)` sends `not-a-uuid`, which must be exactly 404 and counts in `probed`. Builder's run 5: the probe count went from 876 to 878, which matches the restored probes.
* **I2: fixed** in the PR body Explainer ("W2 wrong-type probe"). It states the widened retry, why it was added, and that the retried answer must still name the field. It names the routes the retry was written for. The walk does not log which routes used the retry, which I accept as the one-line reason for not giving a run-4 list.
* **N1: answered** in the PR body under "## Review": kept as a Nit, follow-up if the tech lead wants it. Accepted.
* **N2: fixed.** The suites, graph and count-any results are filled in. The suites run hit the time limit, and the body says so honestly and lists the three suites that read j_10. `REVIEWER_LINE` is the slot for the verdict line.
* **Nothing new in the diff.** The j_10.ts change is the I1 fix only. The other two files are the PR body and this review file.
* Still open, for the tech lead, not this PR: Question 1, the three by-design `missing → 404` lines. Until it is ruled, "j_10 passes twice on main" is not reached.

Verdict: Approve 736be665f3fdc7653a530f73b63bb9d83568fd4d
