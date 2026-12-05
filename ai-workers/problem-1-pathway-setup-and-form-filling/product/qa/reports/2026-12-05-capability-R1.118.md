# qa capability R1.118 — the Demo firm marker (PF-118 part 1), 5 Dec 2026

**Run:** cloud qa, Opus 5.5 medium, started by the desk for Lead 29. Main **2b1e762692** (holds #4954, PF-118 part 1, merged 5 Dec 11:50Z). Live AI off, US$0, :4400 never touched. Duplicate check: no open qa PR names R1.118 or PF-118.

## Verdict
**Partial, parts missing: PF-118 part 2 and part 3.** Clauses 0/2 confirmed.
* Clause 1 ("About eight numbers counted nightly … and a feature-usage table"): **not**: part 2 (nightly snapshot, usage events) is not on main.
* Clause 2 ("the CSV export is audited"): **not**: part 3 (Business and Usage tabs, the audited CSV, the Demo badge) is not on main.
* Under P-606 no Works/Broken score is given before the last part merges; this round records what part 1 delivers.

## What part 1 delivers, and what I found (SA-2-40)
Part 1 has **no screen** (the badge is part 3), so the "person" walk is the Platform Owner's API calls on an isolated copy started with the staff sign-in stand-ins (`isolated.sh … AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`), using the seeded Sample staff.

| Check (live, isolated copy) | Result |
|---|---|
| Our firms list carries `demo` per firm, false on a fresh copy | PASS |
| Support (Sample) 403 · a firm's own session 403 · no session 401 | PASS |
| A stray field → 422 "extra: This field is not allowed here. Nothing was saved." | PASS, words on the field |
| A 5000-character reason → 422 "A reason is at most 500 characters." | PASS |
| An empty or blank reason → 422 "This needs a written reason (up to 500 characters)." | PASS |
| A JSON array body → 422 "Send the details as one JSON object." | PASS |
| GET on the change route → 404 | PASS |
| Each Sample firm (Team, Solo) → 409 "A firm is marked Demo only while it is on an Internal ($0) plan; this firm is on Team (Sample). Nothing was changed." | PASS, in words, names the plan |
| **Can our Owner mark any firm on the product's own data?** | **FAIL → QA-871** |

**QA-871 (Gap · Major, new):** main seeds no Internal ($0) plan and no screen or route creates a plan or moves a firm onto one, so the set path of SA-2-40 is unreachable for a person. The suite proves the set path only by inserting a $0 plan straight into its scratch database. Part 1's logic is right; the data a person needs is missing. It will block part 3's badge walk and part 2's "demo firms left out" walk. Check: `prototype/studio/tests/qa/qa_r118_demo_marker_probe.ts` (4 PASS, 1 FAIL today).

Not probed live, because no firm can be marked (QA-871): set → audit line, double click, clear, non-English reason. These are covered underneath by the suite (below), which seeds its own $0 plan.

## Underneath
* **ci** on #4954's head: run [47495440831](https://github.com/expat-ready/xpatready/actions/runs/47495440831) green. On main 2b1e762692: item-proof 47519803477, walks 47519803486, demo-update 47519803501 green (no ci workflow runs on push to main).
* **Local suites on 2b1e762692**, `run-suites.sh --only`, each on a fresh scratch database or isolated copy, **twice**:

| Suite | Run 1 | Run 2 |
|---|---|---|
| check_pf118_demo_marker.ts | 26/26 | 26/26 |
| check_pf4s_system_signin.ts | 104/104 | 104/104 |
| check_pf16_billing_rules.ts | 58/58 | 58/58 |
| check_pf17_console.ts | 50/50 | 50/50 |
| check_pf28_system_reason.ts | 5/5 | 5/5 |

  What these prove for SA-2-40: after the migration only `platform-owner` and `platform-admin` hold `system/firm:edit`; the Owner sets the marker on a $0 plan with a reason, one firm audit line (before/after, the reason kept off the firm's trail), our console's ALLOWED line with the reason, one `platform.bypass` line; Support, Billing and a firm Owner refused; already marked 409; a paid plan 409 in words; the database refuses a marker on a paid-plan firm and a price rise on a demo firm's plan; a marked firm's plan change refused 409 DEMO_FIRM (PF-16) and every other plan write by trigger; races (plan change in flight, uncommitted paid move, billing sync lock order) answer in words, never 500; the migration applies, rolls back and re-applies.
* **Environment note (not a product bug):** my first run was red (15 FAIL, `tx.platformFirmDemo` undefined → 500) because the lane setup generated the Prisma client on the lane's older branch before I moved to main. After `prisma generate` on main both runs are the ones above. A cloud qa copy should regenerate the client after switching branches.
* **Coverage (c8):** not run this round (one-part capability, API-only; the suites above cover each rule with a pass and a fail).
* **Graph:** not rerun (records-only round; no new route without a test).

## Against requirements and decisions
SA-2-40 (marker, Owner/Admin only, audited, Internal plan only, paid move refused until cleared): met underneath, except reachability (QA-871). "Shown as a badge on the firm detail and in the directory": part 3. SA-9-23 (demo firms excluded from every number): part 2. P-842 puts R1.118 in Release 1: no capability gap from `decision-impact.sh` for it (P-842 is a scope tag).

## What I could not test
Headed walk, 400/1024/1440 px, keyboard, axe: no screen in part 1. Clauses 1 and 2: parts 2 and 3 not on main.

## Questions for the tech lead
1. QA-871: should the Internal ($0) plan be seeded (a migration with an "Internal (Sample)" plan, both prices 0, no Stripe price) in PF-118 part 2, or does our console need a way to put a firm on an Internal plan (a new row)? Without one the Demo marker cannot be used on the demo or in part 3's walk.

## Suggestions
* Seed an Internal (Sample) plan and put no Sample firm on it by default — *Needed for the proof*, *Capability*.
* `lane.sh setup`: run `prisma generate` again after the merge of main in a qa copy — *Later*, *Scaffolding*.
