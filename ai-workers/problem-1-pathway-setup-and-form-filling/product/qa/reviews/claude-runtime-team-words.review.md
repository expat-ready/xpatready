# Review: SE2-TEAM-REFUSAL-WORDS (C6.11 case team), branch claude/runtime-team-words

Round 1 (fresh reviewer, full review), head 3b5e3c9efa93743c2bb940d3fea27aae80f9c3b1, diff `origin/main...3b5e3c9efa`.
Not a risky PR (REVIEW.md §5): words only. No change to permissions, schema, money or CI.

**Summary: 0 Important, 1 Nit, 1 Pre-existing.** CI heads-up below (not a finding under REVIEW §2, but the `types` job will fail).

## What I checked, with evidence
* **Who may do what is unchanged.** `engine/runtime/team.ts:29-31`: the new first branch (`!represent && licensed`) is a
  subset of the old condition `!represent || !licensed`, and the second branch keeps that condition, so together they
  refuse exactly the people the old line refused. `team.ts:64`: same `!firm_admin` guard; only the returned string
  depends on `u.left`. `cannotBeOfficer` and `openingTeam` are untouched.
* **The words are true for each kind of person.** Left: the left check still runs first in `cannotRepresent`
  (`:27`). Licence saved (body and number) but no represent duty: "has a licence saved but does not hold the
  representative duty" (true). No duty and no licence, or the duty with no body or number: "is not a licensed
  representative" (true, as `team.ts:21-22` defines licensed). Left non-admin: "has left the firm" (true). Active
  non-admin: unchanged (see Pre-existing 1 for front office).
* **Other callers.** `api/src/firms.ts:62`, `api/src/team.ts:44,63`, `api/src/team-handover.ts:68-69` and
  `api/src/case-queue.ts:85` read only whether the result is null, so nothing changes there. `api/src/team.ts:72,74,94,108,122`
  pass the text through as the 403 or field error. `web/src/runtime/team.tsx:39,96` only offers `may_represent` people,
  so the new m2 words show only on a stale list or a direct API call. No web file contains the old strings.
* **Existing tests that match the old words still hold.** `tests/runtime/check_c611_team.ts:33` uses user-O, who has no
  licence in `samples/firms.json`, so the words are unchanged. `:49` matches "Only the firm admin" (kept).
  `tests/check_ag1_licence.ts:48` matches "has left the firm" (kept). `check_fo8f3_offer_principal_browser.ts:144`
  stubs its own text.
* **The test fails on main and passes on the branch.** Branch: `check_se2_team_words.ts` gives 11 passed, 0 failed,
  exit 0. Main's `team.ts` (copied with the test into a temporary folder; the working tree was not touched) gives
  7 passed, 4 failed, exit 1: both m2 lines and both m3 lines fail, and the oracle and allowance lines pass. This
  matches the PR body's Mutation section.
* **No-rule-change oracle.** Test lines 49-57 copy main's three conditions and compare refuse or allow for 11 people plus
  a stranger. That proves every "Done when" line.

## Findings
1. **Nit (wording; judgement rule 99/105b).** `engine/runtime/team.ts:30`: "the representative duty" is not a label a
   firm admin sees anywhere. The duty comes from the three sign-off keys (`api/src/platform/identity/keys.ts:45`), and
   the Roles page shows keys such as "Case: form approve". Bug class: internal term in user text. Fix (optional): name
   what to grant, e.g. "… has a licence saved but no sign-off permissions (the representative's), so cannot be the
   representative of record."
2. **Pre-existing (untrue refusal text).** `engine/runtime/team.ts:64` (else branch): an active person with no `case`
   duty, such as front office user-F in `samples/firms.json`, is still told they "work on the case". The PR names this
   under Questions. Fix in a later row: say "works on the case" only when `u.duties.includes("case")`; otherwise use a
   neutral ending.

## CI heads-up (not a finding: the `types` job enforces this, REVIEW §2)
`tests/check_se2_team_words.ts:24`: `duties: ["front_office"]` gets TS2322 ("front_office" is not assignable to
`Duty`) under a strict tsc of the two files. `api/tsconfig.json` includes `../tests/*.ts`, and typecheck.mjs fails on
any error not listed in `typecheck-known.txt`, so `ci` will go red. The full api tsc ran out of memory on this
machine, so this comes from the two-file check only. Fix: cast that one user (`duties: ["front_office"] as unknown as
Duty[]`, which mirrors `firms.ts:51`), or drop the duty. The push then needs a diff-only round.

## Questions (left-out work, for the tech lead)
* The PR's second question, about a person who left but still holds `firm_admin`, cannot happen with real data.
  `api/src/firms.ts:51-53` gives an inactive person `duties: []` and `licence: null`. Only hand-made firm data reaches
  that path, so no row is needed. The first question is Pre-existing 2 above, and one small row is reasonable.

## Screen review and journey test
* No screen, layout or route shape changes. Per the brief there was no browser walk and :4400 was not used, so the
  concept fit, D1-D20, the BIC table and graph steps are N/A for this words-only engine change.
* Journey score: **not scored (N/A)**. No journey was walked in a browser. Rule-level only: plain words 1 (with Nit 1),
  correct data 1 (the oracle). Task, speed, visual quality, accessibility and the rest were not tested, so no out-of-10
  number is given.

Verdict: Approve 3b5e3c9efa93743c2bb940d3fea27aae80f9c3b1
Reviewer: Approve 3b5e3c9efa93743c2bb940d3fea27aae80f9c3b1
