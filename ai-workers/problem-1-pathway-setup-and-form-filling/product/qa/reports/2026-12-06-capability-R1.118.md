# qa capability R1.118 — platform analytics, re-score after PF-118 part 2 (#5200), 6 Dec 2026

**Run:** cloud qa, Opus 5.5 medium, started by the desk for Lead 31 (order of 6 Dec). Main **25c548b456** (merge of #5200: PF-118 part 2 + QA-871's Internal (Sample) plan; part 1 #4954 earlier). Live AI off, US$0, :4400 never touched. Duplicate check: no open PR names R1.118 or PF-118 (open-PR titles searched, 5 Dec ~22:4x UTC).

## Verdict
**Partial, parts missing: PF-118 part 3** (the Business and Usage tabs, the audited CSV, `system/analytics:view`, the Demo badge). No Works/Broken score (P-606). Clauses **0/2** confirmed (unchanged), but clause 1's counting half now works underneath.
* Clause 1 ("About eight numbers counted nightly against last month (firms by status, trial conversion, monthly active users) and a feature-usage table"): **not**. Counted nightly: yes, underneath (`check_pf118_snapshot.ts` 45/45 twice). "Against last month" and "a feature-usage table" are what a person reads on part 3's Business and Usage tabs, which are not on main (`/system/analytics` is the placeholder; `GET /api/system/analytics` 404). Also, no feature records a usage event yet, so the Usage table would be empty (QA-877, new).
* Clause 2 ("the CSV export is audited"): **not**: no CSV route (404); part 3.

## QA-871: **Fixed** (retested, closed)
#5200 seeds the plan `internal` ("Internal (Sample)", $0, no Stripe price, not offered) and, on the Lead's option (b), one platform-only Sample firm on it (`seedDemoFirm`, `DEMO_FIRM_KEY = "sample-demo"`). On a fresh isolated copy, by the product's own data:
* `tests/qa/qa_r118_demo_marker_probe.ts` **5/5 twice** (its last line, the QA-871 line, failed on 2b1e762692; passes now).
* `tests/qa/qa_r118_part2_walk.ts` (new, this round), underneath lines, twice: three Sample firms listed, none marked; exactly one (the Internal plan firm) is marked with a Hindi-and-English reason, the two paid firms refused 409 `DEMO_NEEDS_INTERNAL_PLAN` in words naming their plan; marking it again 409 "This firm is already marked Demo. Nothing was changed."; the list reads `demo: true` after a reload; the clear route empties it (the next run starts unmarked).

## Walk by screens (isolated copy `qa118b` :4472, Platform Owner (Sample) through the console's sign-in card; 400, 1024, 1440 px; twice)
| Screen | Result (both runs) | Shot |
|---|---|---|
| Firms | Lists the demo firm (Sample). **No Demo badge** on the marked firm (part 3, SA-2-40 "shown as a badge") | `firms-<w>.png` |
| Business (`/system/analytics`) | Part 3 placeholder: "Your roles do not include the permission this page needs." — even for the Platform Owner, because `system/analytics:view` is seeded by part 3's migration. Not a bug today; part 3 must seed it | `business-<w>.png` |
| Integrations | "Nightly Business numbers" listed (SA-9-13, SA9-X2), Not checked yet, beside PF-119's services | `integrations-<w>.png` |

Screenshots were taken in the copy (`qa/**/*.png` is git-ignored, so none is committed); the walk script replays them with a shots folder as its second argument. The walk's lines tagged "part 3" (CSV, Business read, badge, "numbers as of") fail today and pass when part 3 merges: 10 PASS, 8 FAIL, the same both runs (no flake).
Keyboard, 200% zoom, axe: not run — part 3's pages are not built; the Integrations page is PF-119's (R1.119), unchanged here but for one row.

## Underneath
* **ci on #5200's head** 8646c019d: ci [47571819889](https://github.com/expat-ready/xpatready/actions/runs/47571819889), pr-suites 47571819945, walks 47571819919, safety, pr-rules, studio-lint all success. On main 25c548b45: item-proof 47577487055, walks 47577487036, demo-update 47577487069 success.
* **Local suites on 25c548b456**, `run-suites.sh --only`, fresh scratch databases, **twice**:

| Suite | Run 1 | Run 2 |
|---|---|---|
| check_pf118_snapshot.ts | 45/45 | 45/45 |
| check_pf118_demo_marker.ts | 26/26 | 26/26 |
| check_bypass_uses.ts | 52/52 | 52/52 |
| check_pf16_billing_rules.ts | 58/58 | 58/58 |
| check_pf17_console.ts | 50/50 | 50/50 |

  What `check_pf118_snapshot.ts` proves (fake clock, seeded firms): each SA-9-1/-4/-5a/-7/-8 number counts its seeded case; BR-1 (an Active firm with an ended subscription, or in Security lock, is not active); BR-3 (reached Trial this month is new; cancel and re-subscribe is active, never also cancelled); trials ending next month not counted; 29 vs 31 days for monthly active users; a sign-up still in set-up counts nowhere; a demo firm adds nothing and counts again once cleared; one row per number per day; two retries then no row, the last good night kept, the failure redacted in the run table, the status line Not working then Working; the column list has no personal data and no money figure; the business time zone cut (a Toronto 30 Nov start is not new in December).
* **Environment note (again, not a product bug):** the first run was red (`tx.platformFirmDemo`/`count` undefined → 500) because `lane.sh setup` generated the Prisma client on the lane's old branch; after `prisma generate` on main all green. Same as 5 Dec's round; the Suggestion stands. Also `require('playwright')` in studio is pinned to a browser build the cloud image lacks: the walk takes `PW_CHROMIUM=/opt/pw-browsers/chromium`.
* **Coverage (c8), graph:** not rerun this round (runtime-only part, each rule has a pass and a fail in the suite above; no new route).

## Against requirements and decisions
SA-9-1, -1a, -4, -5a, -7, -9, -9a, -13, -21, -23, -25 (counting, definitions, demo excluded, no money, status line): met underneath. SA-9-8 (Usage, firms per plan-gated feature) has its port and count, but no caller (QA-877). SA-9-17, -24, -26 (CSV, page reads only the snapshot, two tabs) and SA-2-40's badge: part 3. Observation: the run time is 03:17 business time zone (code and MODULE row) where #5200's body says 02:17 UTC; the code is what review settled (BR-15); no finding.

## Bugs
* **QA-871** Gap · Major — **Fixed**, moved to `qa/BUGS-CLOSED.md`.
* **QA-877** (new) Gap · Major · R1.118 clause 1 (SA-9-8, SA-9-9a) — no feature calls `FeatureUsage.used`, so the Usage tab part 3 builds will always read empty; #5200's Question 2 is open. Owning lane: runtime (with the Lead's answer).
Totals: 0 Blocker · 0 Critical · 1 Major (new QA-877) · 0 Minor; 1 closed (QA-871).

## What I could not test
Part 3's screens (not built). A real nightly run on the clock (the copy lives 30 min; the suite drives the job with a fake clock). The Integrations row after a real night.

## Questions for the tech lead
1. QA-877 / #5200 Q2: which features count as "plan-gated" for SA-9-8? Recommendation: name the five SA-9-9 modules (assessments, prospects, cases, documents, automatic messages) now so part 3's Usage tab has rows to show; otherwise R1.118 cannot reach Works on its clause 1.
2. Part 3's walk should start from the demo firm: will part 3's pack mark `sample-demo` and check the badge and "demo firms left out" on screen? (Recommended: yes, it is SA-2-40 + SA-9-23's only person-visible proof.)

## Suggestions
* `lane.sh setup` / `cloud-setup.sh`: run `prisma generate` after the qa copy moves to main — *Later*, *Scaffolding* (second time it cost a run).
* Part 3: the "What to do" line for "Nightly Business numbers" before its first night reads PF-119's generic "The first check runs within 5 minutes of the server starting"; a nightly job's own line ("The first numbers are counted tonight at 03:17") would be truer — *Later*, *Capability*.
