# PF-22a part 2 (#3860): diff-only review, addf43fde..63f37280e

Reviewer: a fresh Opus reviewer launched by the runtime lane (P-277, diff-only; the round after `Reviewer: Approve addf43fdea2c50c348d09054541fbfbbdf25f09d`). Committed on branch `review/3860`, cut from the PR head, because this cloud lane's GitHub comments are refused (A552, the founder, 1 Dec). The Lead posts the last line on #3860, citing this file and commit.

**Scope:** `git diff addf43fde 63f37280e`, one commit, three files under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`:
* `ports/contracts/custom-field-port.contract.ts` (new);
* `ports/custom-fields.ts` (one `// utc-day:` reason);
* `tests/check_pf22a_custom_fields.ts` (C1 now runs the contract).

**Why the commit exists.** The ready check on addf43fde failed on two rules that main added after the PR's earlier rounds:
* `tools/check-port-contracts.mjs` (PF-0c): CustomFieldPort had a real adapter and no contract.
* `product/tools/utc-day-check.py` (LR-138): the DATE value check cuts a timestamp to a calendar day without giving a reason on the line.

**Verdict: 0 Important, 0 Nit, 0 Pre-existing.**

## Checks run on 63f37280e
* `node tools/check-port-contracts.mjs`: exit 0, 0 problems. `--list` shows CustomFieldPort with its contract `ports/contracts/custom-field-port.contract.ts`, run in `tests/check_pf22a_custom_fields.ts`.
* `python3 -I product/tools/utc-day-check.py origin/main..63f37280e`: exit 0.
* `npx tsx --tsconfig api/tsconfig.json tests/check_pf22a_custom_fields.ts`: **68 passed, 0 failed**, the same as the builder's run. All 6 contract cases pass on fakeCustomFields, EntityRegistry and CustomFieldRegistry, and the DW3 case passes.
* CI on 63f37280e: green, all of ci, fast, pr-suites (every part), pr-rules, module-cards, types and CodeQL.

## The contract
* **Every case maps to a promise in `ports/custom-fields.ts`:**
  * a kind registers once, and a second registration is refused;
  * kinds come back in order;
  * `accessOf` gives back the checks given, and is undefined for a kind no module registered (the routes answer 400 `UNKNOWN_KIND`, `custom-fields/service.ts`);
  * a kind that is not a name (`EntityKind`) is refused;
  * a missing canView or canEdit is refused.
* **Nothing asserts more than EntityRegistry does.** On a second registration or a missing check, the refusal is thrown before `set`, so "keeps the first" and "neither registered" hold.
* **No case is vacuous.** The DW3 `Twice` registry fails exactly the second-registration case. Dropping the name rule, the canView/canEdit check or the insertion order would fail the other cases.
* **Nothing from the old C1 helper is lost.** Read-back, second registration, bad name, missing canEdit and unknown kind are all kept. Order, "keeps the first" and a missing canView are added.
* **House conventions:** `defineContract`/`expect`/`expectRefused` with a `make` factory, a header naming its sources (as `clock-port.contract.ts` has), and imports only `./contract.ts` and `../custom-fields.ts` (the ports/ folder rule).
* **Observation, not a finding:** `check-port-contracts.mjs` counts one adapter (EntityRegistry), because it does not see `CustomFieldRegistry extends EntityRegistry` as a second one. The test runs the contract on CustomFieldRegistry anyway.

## The utc-day reason (`ports/custom-fields.ts:103`)
The reason is true. The DATE branch builds `new Date(\`${s}T00:00:00Z\`)` from the typed `YYYY-MM-DD` and compares `toISOString().slice(0, 10)` with it only to check that it is a real calendar day. It stores and returns `s`, reads no current time and never works out today.

## Mutations (by the builder, real runs on 63f37280e)
* EntityRegistry's second-registration refusal removed: the test fails (exit 1; 62 passed, 6 failed).
* EntityRegistry's canView/canEdit check removed: the test fails (exit 1; 62 passed, 6 failed).

Verdict: Approve 63f37280e7fd66bc2ab8fe33fc13979d9772de7c
Reviewer: Approve 63f37280e7fd66bc2ab8fe33fc13979d9772de7c
