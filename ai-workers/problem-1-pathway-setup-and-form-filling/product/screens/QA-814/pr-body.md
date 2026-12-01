**What and why.** QA-814 (Bug, Major; re-ruled Major by Lead 16 on #4574). The first lead a firm adds by hand answers a raw 500 if the firm's front office was never set up (FO-1a sales setup: no `fo_sales_setup` row). Prisma reports P2003 on `fo_arrival_receipt_firm_id_fkey`. FO-1a's seed runs only from `firm-seed.ts` and on first use by the booking port, assignment rules, the import and the person port. It did not run on the manual leads path, and the demo reset and `isolated.sh` never ran it either.

**Explainer** (LR-141)
What changed: a firm whose front office was never set up can now add its first lead by hand. The arrival path sets up the firm's front office first (stages, reasons, web form, services), exactly as a first booking already did, and the lead is saved (201). A fresh lane copy (`isolated.sh … start`) now sets up the Sample firms' front office once the server is up.
Why: a firm made in the app whose first act is adding a lead by hand is a real person's path (Lead 16 on #4574).
What could break: arrivals now read `fo_sales_setup` once before the receipt (one indexed read). A firm FO-1a never seeds (DELETED, ABANDONED) still fails the arrival (now with a named error, not a key violation). `isolated.sh start` takes a few seconds longer, and if the seed fails it stops the copy and refuses to start instead of handing back a half-set-up copy. `PLATFORM_SAMPLE_SEED=off` skips the seed.

**Plan (as built).**
- `api/src/front-office/sales/arrival.ts`: `setupFirst(tx, firmId)` runs at the top of `arrive()`, in the arrival's transaction. If the firm has no setup row, it calls `seedFirmFrontOffice` (idempotent, row-locked), then reads again. This is the same pattern as `PrismaArrival.setup` (booking) and the person port. It covers the manual door (`leads.ts` add); the web form door already has a setup row because its form row needs one. No shared helper existed, so none was added and the other four callers are unchanged.
- `tools/isolated.sh`: once the server answers, it runs `api/src/front-office/firm-seed.ts` against the copy's database (`seedSampleFirmsFrontOffice` + `seedCreatedFirms`, the same command qa used as the workaround). It is skipped with `PLATFORM_SAMPLE_SEED=off`.
- `tests/check_qa814_manual_lead_seed.ts` (new) and `MODULE.rows/QA-814.md` (its Tests line).

**Checks and results** (this copy)
- `tests/check_qa814_manual_lead_seed.ts` on an isolated copy (`zsh studio/tools/isolated.sh qa814 4476 start PLATFORM_IDENTITY=local && tsx --tsconfig studio/api/tsconfig.json studio/tests/check_qa814_manual_lead_seed.ts 4476 xr_studio_qa814`, port 4476, never :4400): **7 passed, 0 failed, exit 0**.
  - S1: both Sample firms have a seeded front office on a fresh copy.
  - S2: a firm made with no front office (firm, Owner, plan, accepted terms, as sign-up leaves one) adds a lead by hand. The answer is 201 with the lead (door MANUAL). Underneath, the setup is seeded once (`seeded_at`, stages, reasons), there is one lead owned by the Owner, and the receipt is CREATED.
  - S3: the same Add again returns the same lead, with no second lead or setup row.
  - S4 (fail case): an Add with no source on another unseeded firm answers 422 naming `source`, never 500.
- **Mutation:** with `await setupFirst(tx, firmId);` removed from `arrive()`, the same check on a fresh isolated copy gives **3 passed, 4 failed, exit 1**: S2's Add answers **500** ("Something went wrong on the server"), as qa saw.
- Touched suites, `run-suites.sh --only` (each by its usage line): **8 suites, 0 failed, exit 0**: qa814_manual_lead_seed 7 · fo2_leads_prospects 119 · fo10_assignment 42 · fo1a_sales_schema 124 · fo3_booking 133 · fo2p3b_arrival_port 53 · fo9b_phone_doors 26 · pf0bp_body_errors 15.
- `graph.mjs --check` exit 0. `count-any.mjs --against origin/main`: 415 → 415. eslint clean on the changed files.
- `run-suites.sh --changed` selects ALL, because `tools/isolated.sh` is read by every isolated suite. Here I ran only the suites of the touched files; the PR's GitHub check runs the rest.

**Before and after:** no visible change. Before, Front office › Leads › Add on an unseeded firm showed the server error. After, the lead opens.

**On the demo:** nothing to try on the Sample firms, which the demo already seeded earlier. On a firm made by sign-up, adding a lead by hand as the first act now works.

**Cost:** US$0. Live AI off. No migration, no shared contract changed.

**Review round 1** (fresh Opus reviewer at 6c02c9e59; `screens/QA-814/review.md` on branch `review/runtime-qa814-seed`): **Approve**, 0 Important, 3 Nits, 1 Pre-existing. The reviewer ran the check on its own copies: 7/7 as built; 3/7 with the seed call removed (S2 and S3 answer 500); S1 fails with main's `isolated.sh`. Both halves are proven. A Nit starts no push, so they are answered here:
- N1 `sales/arrival.ts:78`: a DELETED or ABANDONED firm gets a plain Error (500). No door reaches it today. Recommend `conflict(…, "NO_FRONT_OFFICE")` as `assignment/rules.ts:63` does, with the next change here.
- N2 test S4 passes without the fix (the source check runs before `arrive()`): it is a regression guard, not proof. Recommend relabelling it.
- N3 `isolated.sh`: with `PLATFORM_SAMPLE_SEED=off` exported and `=on` passed as an argument, the server seeds the Sample firms but this step skips. This is an edge case.
- Pre-existing: `firm.created` has no in-app subscriber (`platform/firms/signup.ts:352`, `firm-seed.ts:162`), so an app-made firm has no stages, reasons or web form until a first-use path runs. Recommend a backlog row if the Lead wants setup at creation.

Reviewer: Approve 6c02c9e591082622c18023f45039191a22b1e1d3

**Questions:** Question for the tech lead: this cloud lane's PR open was refused (permission denied on `POST /pulls`). Please open the PR from `claude/runtime-qa814-seed` with this body (title in `screens/QA-814/pr-title.txt`), then post the line above. Labelling waits on the founder's permission decision tonight.

Done when: `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_qa814_manual_lead_seed.ts 4476 xr_studio_qa814` exits 0 on an isolated copy (a fresh firm with no fo_sales_setup adds a lead by hand and gets 201 with the seeded setup) and fails with 500 when the seed call is removed; the selected suites pass on the lane's isolated copy; Opus reviewer Approve on the exact head; stop after 3 tries on any step and ask the tech lead.
Mutation: `await setupFirst(tx, firmId);` removed from arrive() in sales/arrival.ts -> tests/check_qa814_manual_lead_seed.ts fails (S2: 500, exit 1)

Card unchanged: the arrival path's entry points, tables and invariants are as listed; the new test is in `MODULE.rows/QA-814.md`.

Duplicate check: read origin/main ea7fa8297 (2 Dec); searched `qa/BUGS.md` (QA-814 is on #4574's branch only, Open), `BACKLOG.md` (no QA-814 row), the 80 open PRs' titles and files (none names QA-814 or touches `sales/arrival.ts` or `tools/isolated.sh`), and main's callers of `seedFirmFrontOffice`. Found none.

Docs read: none (no new library API).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda9BngSkcfFVq77HXPD
