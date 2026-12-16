# Breaker r2: IJ-2 (identity join, part 2), round 2
PR #6464 · head c870ebb611f2497253be81ea8f11bf49c170bde7 (code 50d312ab09) · scope: `git diff c621459 50d312ab09` only (M1, m4, I1, N2) · fresh isolated copy brk_ij2b on :4694 (AI_LIVE=off, PLATFORM_IDENTITY=local), stopped at the end · US$0.
The PR's check on the copy passed: `check_ij2_firm_from_platform.ts 4694`, 32 passed, 0 failed. api.log shows no 5xx. Firms were made by sign-up. Staff and statuses were set with psql on the copy. Licence records were saved through `PUT /api/platform/staff/:id/credential`.

## Findings (none Blocker or Major)

**m1 Minor (I1): `representativeCategoryKey` matches free text that is not a College member.**
`engine/runtime/team.ts` (new `representativeCategoryKey`): the regex `/^rcic$|^college member\b|\(cicc\)$/` accepts any text that starts with "college member" or ends with "(CICC)". The credential route stores free text ("words as given", 1 to 100 characters). Owner's licence saved through the API, then `GET /runtime/cases/:id/team` → `imm5476.facts`:
- `"Paralegal (CICC)"` → `"representative.representative_category":"rcic"`
- `"Not a College member (CICC)"` → `"rcic"`
- `"college member, struck off"` → `"rcic"`
- `"RCIC-IRB"` → `null`; `"Lawyer (law society)"` → `null` (held)

This breaks the function's own promise: "Only the key the library is known to use is given; any other type gives none, so the question stays asked." A non-list type can write "CICC" onto IMM 5476. Expected: an exact match on the list label ("College member (CICC)") or the seed key ("rcic"). Minor, because the Licences screen offers only the fixed list.

**m2 Minor (I1): the category and the licensing body can disagree.**
`PUT …/credential {representativeType:"College member (CICC)", licensingBody:"Law Society of Ontario"}` → 200 `saved:true`. The facts then give category `rcic` while `representativeLicence` takes the licensing body from the law society, so IMM 5476 gets two facts that contradict each other. The credential route accepting any pair is pre-existing; it is noted because I1 now derives the category independently of the body.

**m3 Minor (I1): for a type with no key, the Team panel shows "category ." with nothing after it.**
`web/src/runtime/team.tsx:103` prints `category {facts["representative.representative_category"]?.toUpperCase()}`. For a lawyer the value is `null`, so the panel reads "IMM 5476 fills: membership number R740001, category ." Expected: the category left out, or shown as "asked on the form".

**m4 Minor (M1): the default officer is the firm's first case officer, never the person opening the case.**
In firm A (Owner plus Officer One, Two and Three, all CASE_OFFICER), Officer Two opened a case without naming officers → 201 with `officers:[{"name":"Officer One"}]`. The case lands on a colleague's desk, not the opener's. Officer Two can still read it (200) because every seeded role holds `view.all`. A firm that removes that key (`case-access.ts:9`) leaves the opener unable to see the case they opened. The web dialog prefills the same person (checked: same id), so nothing is hidden from the user. Suggest: when the opener is a non-representative case officer, they are the default.

## What held
- **M1:** with the case officers left out there is exactly one officer: 201, `[Officer One]`, never all of them. This is the same person the web dialog's rule picks (`team.tsx:42`, same id). With Officer One DEACTIVATED, the next active one is picked (`[Officer Two]`). `caseOfficers: []` → 400 "Choose at least one case officer." The engine's unit pass and fail in the check cover a firm with no non-representative officer (the representative becomes the officer).
- **m4:** a SUSPENDED person is listed in `GET /runtime/firm` as `{"name":"Officer Three","duties":[],"licence":null,"may_represent":false,"may_be_officer":false,"left":true}`. Naming them as officer → 422 "Officer Three does not work on cases." Every web list that offers people filters on `may_represent`/`may_be_officer` (`team.tsx:39,40,92,93`), so a person who left is named but never offered.
- **I1:** `"rcic"` and `"College member (CICC)"` → `rcic`. Lawyer, paralegal and notary labels → `null`, so the form asks for the category.
- **N2:**
  - Firm A's session on a Sample firm case's team → 404.
  - A request carrying both a session and `x-actor: user-O` → the session wins: its own firm only.
  - `x-actor user-O` alone → its own firm.
  - From the code: every `firmByKey(...)!` in `team.ts` (52, 69, 91, 105) runs after `runtime.reach`, which already refuses a case of another firm. A null from the new early return therefore cannot reach those `!`. I found no API path that reads another firm's people.

Breaker: Approve c870ebb611f2497253be81ea8f11bf49c170bde7 (Blocker: none; Major: none; Minor m1-m4 for the author's choice)
