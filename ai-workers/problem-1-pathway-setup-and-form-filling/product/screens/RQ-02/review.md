3 Important, 2 Nit, 0 Pre-existing

# Review: RQ-02, the case rule as data (PR #5895), round 1

Reviewer: a new reviewer with no earlier round on this PR. Exact head: `c421e38f5107ae9d0f1c390eaf11fa40550bfa1c`, branch `claude/brave-babbage-b6f4dd`. Diff: `git diff origin/main..HEAD`, three new files (`engine/runtime/case-rule.ts`, `samples/case-rule.json`, `tests/check_case_rq02_case_rule.ts`). There is no screen, so there is no UI walk and no journey score (the brief says so). Not a risky PR under REVIEW.md §5: no money, permissions, schema, migration, CI or merge rules.

Checked against: the shape note `design/rq-rows-shape-2026-11-24.md` §3 "RQ-02" on origin/main, amended by P-952 "Same basket" (`origin/lead/2026-12-08` DECISIONS.md line 13); P-319 "no combination key, form number or program-specific branch in engine code" (`.claude/rules/conventions/engine.md`); AGENTS.md rule 4 (values Sample and cited), rule 5 (no personal names); "no edit to `api/src/runtime.ts`".

## What I ran (exit codes)
* `cd …/prototype/studio && npx tsx tests/check_case_rq02_case_rule.ts`: **exit 0, 32/32 passed.**
* Mutation, on the working copy and then restored: in `samples/case-rule.json` I changed `"retail.permanent_residence": "PERMANENT_RESIDENCE"` to `"TEMPORARY_RESIDENCE"`. Result: **exit 1, 24/32.** Eight checks failed: both Program-basket fails, the unpaired open work permit, the two-principal fail, the every-application fail, the flip check, the no-pair check and the reworded check. I then ran `git checkout -- samples/case-rule.json`, and `git status --short` was clean. This matches the PR's mutation line.
* I wrote a probe script in the scratchpad, outside the repository, to test the edge cases below. Its output is quoted under each finding.
* Cited quotes checked against the decision records. "Same basket" is from P-952. "when the program level is the same" is from P-814 (1). The P-493 (3) and P-492 (2) quotes are word for word in `decisions/DECISIONS-P-1-to-P-764.md` lines 278-279. Status is "Sample, Unconfirmed: expert". No personal names. `api/src/runtime.ts` is not touched.
* P-319: the engine source names no combination key, program, basket or pathway. The only literals are the level names `"pathway"` and `"program"` and the reason codes. Test (0) checks this against the data's keys.

## Done-when, line by line
| Done-when line | Proved by | Holds? |
|---|---|---|
| A pass and a fail per level: Pathway | test lines for WP+SP → JOIN and WP+LM → OTHER_PATHWAY | Yes |
| Program basket | WP+VV → JOIN; WP+FS and FS+WP → OTHER_PROGRAM, advisory, words contain "Open a linked case" | Yes |
| Category, Sub-category | The fail exists only on an edited copy of the data (`sameCaseWhenSame` widened), because the shipped rule is basket only. The test says so in its labels. | Yes, honestly labelled (see Nit 1) |
| Per client kind (PERSON, COMPANY) | Two passes and two KIND_MISMATCH fails, `advisory === false` | Yes |
| Spouse's open work permit beside a PR sponsorship case → NEW_CASE, RELATED | test (3), with the existing case holding one application only | Yes for that case. Wrong when the case holds two or more open applications (Important 1). |
| Two PR applications: different principal → NEW_CASE; same principal → JOIN | test (4) | Yes when both principals are given. Wrong when they are missing (Important 3). |
| Changing the data changes the answer, no code change | test (5) and my mutation | Yes |
| Mutation fails the test | run above | Yes |

## Findings

### 1. Important: the answer depends on the order of the open applications, and the RELATED link is lost
`engine/runtime/case-rule.ts:67-79` (and the doc comment at :58, "The first NEW_CASE found is the answer"). **Bug class:** order-dependent result.

The loop returns the first NEW_CASE it meets for any open application, so a later application's related pair is never reached. Probe, on the shipped data, with a PR case holding `fs.spouse` and `pnp.express_entry` (same principal, so the two JOIN each other) and the spouse's open work permit being added:
```
[FS,PNP]+OWP RELATED
[PNP,FS]+OWP OTHER_PROGRAM
```
The same case gives two different answers, and in the second the P-952 link kind `RELATED` is dropped. The callers (RQ-06, RQ-07) will pass `existing` from a database read with no promised order. P-952 says the open work permit beside a PR sponsorship case is linked as RELATED. The function meets that only when the sponsorship happens to come before any other application in the list. Test (3) uses one open application only, so it cannot catch this.

**Fix:** before the per-application loop, look for a related pair across all of `existing`. If one is found, answer RELATED with that pair's `linkKind`. Alternatively, collect the answer for every open application and pick one by a fixed reason order stored in the data. Add a test that gives both list orders and expects the same answer. **Root cause** fix.

### 2. Important: `ruleFrom` accepts broken data and reads it as a guess, despite its own contract
`engine/runtime/case-rule.ts:41-51`. Also `:62`, where `own(rule.words, reason) ?? reason` falls back to the raw code. **Bug class:** incomplete data validation.

The docstring says "broken data is refused in words, never read as a guess". Test (6) (`tests/check_case_rq02_case_rule.ts:116-120`) checks four shapes only. The probe shows these are all accepted:
```
typo onePrincipal accepted; two PR principals -> JOIN          (onePrincipalPerCase: ["PERMANENT_RESIDENT"])
missing word -> "OTHER_PROGRAM"                                  (staff would see the raw code)
pair without linkKind -> {"reason":"RELATED", … no linkKind}     (RQ-07 gets no link kind)
non-string basket accepted: true                                  (programBasket value 7)
```
The first is the serious one. A one-letter typo in the data file silently turns off P-493 (3), "one case never holds two permanent residence applications with different principal applicants", and nothing refuses the file. P-319 moves the rule into data, so the data check is the only guard left.

**Fix:** in `ruleFrom`, also refuse with words when:
* a `programBasket` value is not a non-empty string;
* an `onePrincipalPerCase` entry is not one of the `programBasket` values;
* a `relatedPairs` entry lacks string `inCase`, `adding` or `linkKind`;
* `words` lacks a string for any `CaseRuleReason`.

Then drop the `?? reason` fallback, and add one `refused(...)` case for each new check.

### 3. Important: missing input is read as a match ("never a JOIN by guess" does not hold)
`engine/runtime/case-rule.ts:73` and `:77`. **Bug class:** null treated as equal.

The PR body claims: "A pathway or program the data does not know → NEW_CASE, advisory (never a JOIN by guess)". Two inputs break it:
* **Missing principals.** `principalPartyId` is optional in the type (`Application`, line 13). `(e.principalPartyId ?? null) !== (adding.principalPartyId ?? null)` treats two missing principals as the same person. Probe: `PR null principals JOIN`. A caller that forgets the principal applicant gets JOIN for two PR applications, which is the case P-493 (3) forbids.
* **Unknown program in an empty case.** The adding application's basket is checked only inside the loop. With `existing: []`, an unknown program gives JOIN (probe: `[]+unknown program JOIN`), while an unknown pathway gives PATHWAY_NOT_KNOWN. The two unknowns are handled inconsistently, and the PR's claim is wider than the code.

**Fix:**
* When the basket is in `onePrincipalPerCase` and either principal is missing, answer NEW_CASE. Use a reason in the data, for example `PRINCIPAL_NOT_KNOWN`, advisory.
* Alternatively, make `principalPartyId` required in the type.
* Check `basket` once before the loop, as is done for the pathway.

Add a test for each.

### Nit 1: the test header says the paths are the sample tree's, but several are invented
`tests/check_case_rq02_case_rule.ts:6` and lines 25, 27, 31, 32. **Bug class:** misleading test comment.

`sp.inside`, `lm.low_wage` and `cd.atlantic` are not in any `samples/*.json` file. The category keys `family_sponsorship`, `lmia` and `designation` are not the tree's either: the tree has `family_sponsorship.spouse_partner`, and `lmia` is a program key there. The logic tests are still valid because the function reads only these inputs.

**Fix:** say "illustrative keys shaped like the sample tree", or use real keys.

### Nit 2: the "Category pass (shipped data)" check repeats the Program-basket pass
`tests/check_case_rq02_case_rule.ts:56` runs exactly the WP+VV call already asserted at the Program-basket pass. It proves nothing new. The real Category pass is the SP+SP_IN check on the edited data, just below it.

**Fix:** drop it, or relabel it so the per-level count is not inflated.

## Questions (left-out work, P-582)
* The builder asks whether `path.program` should carry the basket node's key (`retail.temporary_residence` …). Those nodes are still named "pathways" in `samples/programs.json` and `samples/wave1.json` (P-112 names). I agree with the recommendation: accept, and keep the tree's naming out of this row. The tech lead decides.
* The related pair's adding key `owp.spousal_sponsorship_inside` is Sample: there is no such combination yet. Agreed: keep it as a Sample key in the data. It needs a register row so it is replaced when the combination is set up.
* The reverse order is not covered: the open work permit is already in a case and the PR sponsorship is added. `relatedPairs` matches one direction only. Whether the reverse should also answer RELATED is for RQ-07 or the tech lead. Name it there; it is not a finding here.
* The PR notes that `run-suites.sh --changed` selects ALL through a false link (`case-rule.json` → `provincial-streams-load.ts`). I did not verify this. If it holds, it is a tool row for the tech lead.

## Verdict
Changes: three open Important findings, each with a clear fix and a test to add. The approach is right. The rule is data, the engine is free of keys, the Done-when lines are proved for the simple cases, and the mutation fails as claimed.

Reviewer: Changes c421e38f5107ae9d0f1c390eaf11fa40550bfa1c
