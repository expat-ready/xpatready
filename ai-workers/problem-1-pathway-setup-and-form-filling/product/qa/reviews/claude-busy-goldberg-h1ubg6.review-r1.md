# Review r1: PR #6464, IJ-2 (identity join, part 2: firms from the platform tables)

Branch `claude/busy-goldberg-h1ubg6`, head `c6214592978102dd63f64114a8b6564b1aa4680f`, read with
`git diff origin/main...c621459`. Fresh reviewer, round 1. Risky PR (identity and permissions path, REVIEW.md §5).

**1 Important, 3 Nit, 1 Pre-existing**

## What I ran (isolated copy `rv_ij2` on :4637, AI_LIVE=off, PLATFORM_IDENTITY=local; stopped after; US$0)
* `tests/check_ij2_firm_from_platform.ts 4637 xr_studio_rv_ij2`: **24 passed, 0 failed**.
* `tests/check_cst1_queue.ts` (its own scratch database): **18 passed, 0 failed**.
* `tests/runtime/check_c611_team.ts 4637 xr_studio_rv_ij2`: 69/70. The one fail (the IMM 5475 designated-individual
  keys check, line 78) uses only `samples/firms.json` and the engine, which this PR does not change in behaviour: not
  caused by this PR (see P1).
* `GET /api/runtime/cases/:id` 17 to 44 ms and `GET /api/runtime/cases` 6 to 8 ms on the copy: the new firm reads add no
  visible cost on the case read or the list (the list does no firm read).
* A direct call of `engine/runtime/team.ts representativeLicence` with the licence the Licences screen saves (see I1).

## Checked and sound (no finding)
* **Cross-firm reads.** Every caller passes either the session's firm (`case-queue.ts:78`, `firmOfActor` for a staff
  member) or the firm of a case already through `Runtime.reach` (`runtime.ts:187`, firm id compared; `whole()` 404s a
  case of another firm than the request's). The case door sets the request's firm from the simulated person's own firm
  (`firmIdOfActor`, now via `simulatedFirmKey`), so in practice the `currentFirm` shortcut in `firmById` is taken and
  `withFirm` only runs where the request has no firm. Role permissions are a global table (`platform_role_permission`
  has no firm id); grants and credentials are read through the firm's own staff rows. Cross-firm 404 is tested (c).
* **Deactivated or suspended people** (`firms.ts:44-48`): no duties, no licence, `left: true`; so `cannotRepresent`,
  `cannotBeOfficer` and `cannotAssign` refuse them, `openingTeam`'s default officers skip them, `Team.firm` hides them,
  and a departed representative's licence is not printed (`representativeFacts`/`representativeLicence` get a null
  licence). Their name stays for history (`nameOf`). Tested both ways with user-T.
* **Ids.** `caseIdOfStaff` is the same rule as IJ-1's `staffActorOf` (actor id, else lower-case staff id), so
  `case_team_member.user_id`, `runtime_case.created_by` (`actor.id`) and the firm's users agree; the contract regex takes
  only lower-case UUIDs, membership is still the server's check (`cannotRepresent`: "not in your firm"). Take it writes
  the same id it looks up (`case-queue.ts:76-81`).
* **Awaits.** Every `firmOfActor`/`firmByKey`/`firmById` call site is awaited (grep of `api/src`); `stampOf` and
  `Team.firm` became async and both callers await or return the promise. No `.solo` on a promise
  (`review-rounds.ts:203` awaits).
* **Hot paths.** One firm read per review-round view (hoisted), one per team chip, one per IMM 5476 prefill; the list
  path does none.
* **The Done-when lines.** "A firm made by sign-up opens a case": pass (201, case under the new firm id, team names the
  Owner with the saved licence) and fail (no licence record: 400 in words, nothing written; another firm: 404).
  "firms.json is not read outside the Local seed": static pass plus a planted-read fail.
* **CST1-4 change**: the old fail asserted that a Case Officer with no actor id is refused; IJ-2's whole point is that
  such a person is now a member of the case team by staff id, so the pass line is the right new rule (see N1 for what
  the fail line lost).

## Findings

### I1. Important: IMM 5476's representative category takes the Licences screen's label, not the library's key
* **Where:** `api/src/firms.ts:46` (`category: c.representativeType`), feeding `engine/runtime/team.ts:71` and `:184`
  (`"representative.representative_category": u.licence.category`).
* **Bug class:** wrong data on a form (unmapped free text into an option key).
* **Evidence:** the Licences screen (`web/src/modules/platform/account/licence-form.tsx:76-77`) saves the type as its
  label from `samples/representative-bodies-ca.json` (`"College member (CICC)"`, `"Lawyer (law society)"` …); the
  server stores it as given (`identity/service.ts:394`, any 1-400 characters). Only the Sample seed writes `"rcic"`, the
  library's key that `tests/runtime/check_c611_team.ts:54,63` expects. Before this PR the platform licence never reached
  the case side; now it does. Direct call with the screen's value:
  `representativeLicence(...)` → `{"representative.representative_category":"College member (CICC)", "representative.licensing_body":"cicc", ...}`:
  the body is mapped to the library key (`licensingBodyKey`), the category is not. So every case of a firm made by
  sign-up (the very case this row enables), and any Sample firm whose licence is re-saved on the Licences screen, fills
  IMM 5476's category with a label the form's option list does not hold. The new test hides it: it saves
  `representativeType: "rcic"` by API (`tests/check_ij2_firm_from_platform.ts:110,119`), a value the screen never sends.
* **Fix:** map the stored type words to the library's category key in one place (as `licensingBodyKey` does for the
  body: the screen's four labels, the seed's `rcic`, and an unknown value → left out, so the form asks as before), use
  it in `firms.ts` (or in `representativeFacts`/`representativeLicence`), and add a pass/fail to the IJ-2 test that
  saves the screen's own label and reads the case's IMM 5476 category back (pass: the library key; fail: an unknown
  type is left out, never printed as typed).

### N1. Nit: Take it's NOT_AN_OFFICER refusal lost its only test
* **Where:** `tests/check_cst1_queue.ts:138`; refusal at `api/src/case-queue.ts:79-80`.
* **Bug class:** weakened check. The new "fail" line asserts TAKEN (a different rule, already CST1-3's); nothing in
  `tests/` now reaches `NOT_AN_OFFICER`. It is close to unreachable today (the route needs `agent/case:edit`, which is
  the whole `case` duty), so not blocking. Fix: one fail where the firm rows no longer give the case duty while the
  session still holds the key (end the person's CASE_OFFICER grant in SQL mid-session), expecting 403 NOT_AN_OFFICER and
  no officer row; or say in the test why it is unreachable.

### N2. Nit: `firmById` silently switches the walls when called inside another firm's scope
* **Where:** `api/src/firms.ts:33`.
* **Bug class:** missing wall check (latent; no caller does it today, see above). `enterFirm` refuses a second firm
  (`notInFirm`); `firmById` instead runs `withFirm(otherFirm)` and reads that firm's people, emails and licences.
  Fix: when `currentFirm()` is set and differs, return null (or `notInFirm()`), so a future caller cannot read across.

### N3. Nit: the static Done-when has two named exceptions the row does not list
* **Where:** `tests/check_ij2_firm_from_platform.ts:33-36` (`web-address/firm-created.ts` allowed) and `:50-52` (the demo
  reset and golden check read the file through `sampleFirmKeys()`, a line labelled "fail" that is a pass assertion).
  Both are Local or one-off and outside the case side, so fine in substance; say so in the PR body against the row's
  "not read outside the Local seed", and label line 50 as a pass.

### P1. Pre-existing: `tests/runtime/check_c611_team.ts:78` fails (69/70)
* The check reads `representativeContact` over `samples/firms.json`'s Sample firm and finds a key matching
  `^person\.(address_|phone_|email$)`; neither the engine function nor the file changes in this PR. Bug class: stale
  check or key regression on main. Log for a later row.

## Questions (left-out work, P-582)
* Simulated persons in Local (`x-actor: user-T`) keep `core.ts RUNTIME_ACTORS` duties even when their platform row is
  deactivated (IJ-3's row, per the code comment): confirm IJ-3 covers it.
* `left: true` also marks a SUSPENDED person (who may come back): words only, no behaviour difference; fine if intended.

## Journey test
Not run: the PR changes no screen (API, engine type, contract regex, tests); the screen-review and journey-test skills
apply to a screen row. No journey score for this check.

Reviewer: Changes c6214592978102dd63f64114a8b6564b1aa4680f
