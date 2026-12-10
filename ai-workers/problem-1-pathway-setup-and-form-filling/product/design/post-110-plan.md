# After the 110: work split, check flow upgrade, names and repository clean-up

Founder, typed 10 Dec 2026 ~05:4x IST via Founder desk 22: "after the 110, divide everything, have a clear plan, upgrade our Release 1 check flow; if we need to change any names, and when we do the clear repo clean-up, identify all of that; guide me and recommend". Written by a records session for the current Lead (owner from here). **Plan only: nothing is moved, renamed or deleted by this PR.**

Measured from `origin/main` **eaa1265177** (read 05:33 IST 10 Dec) and the completion register on PR #6216 head **6447a254db**. Every number has its command in §7; estimates say "est."; what was not measured says so.

## One page

**Where we are.** Release 1 Works 108/110 (R1.1 and R1.5 Partial; 110 est. ~20:00 IST today, rolling-flow-plan v2). The completion register holds 902 rows: **553 open**, of which **246 are essential** and **38 are in the demo-ready set**. P-968 holds builders until 110.

**Founder decisions already taken (typed ~05:5x IST 10 Dec, via Founder desk 22; DECISIONS P-989, #6224), folded in here (§1.1):** the demo is in 3–4 days (**Sun 13 Dec, Mon 14 Dec at the latest**, not 18 Dec); the demo and launch build has **no AI workers**; it is the guardrail product built from the team's code and requirements. Release 1's built AI assists (field mapping C3.x, document reading C6.5, form review C7.5) stay and must work. Requirements that AI workers will cover get the category **"AI worker"** and are told as a concept in the demo. The AI layer starts after the demo. The candidate first AI worker is the **Set-up co-pilot**, assessed in §1.2.

**The split (§1).** Nine tracks, five waves, one owner per track:

| Wave | Dates (IST) | Goal | Exit measure |
|---|---|---|---|
| W0 Close | Thu 10 Dec | 110/110 | qa Works on R1.1 and R1.5 |
| W1 Demo sprint | Fri 11 – Sun 13 Dec | the **19 demo-critical rows** (§1.1) Done; rehearsal Sat 12 Dec evening; video Sun 13 Dec (fallback Mon 14 Dec) | 0 open demo-critical rows; video in the private home |
| W2 Decide and tidy | Mon 14 – Wed 16 Dec | E1 decided at the Mon 14 Dec 11:00 re-forecast; the other 19 demo-set rows; clean-up stage A Tue 15 Dec; U2 check; "AI worker" category on the register; CMP-REPORT | E1 answered; demo set 38 → 0 |
| W3 Essential build | Thu 17 Dec – Fri 15 Jan 2027 | essential open 234 → 0 (246 less the 12 AI-worker rows now out of Release 1); production stood up; stage B Sat 19 Dec; Set-up co-pilot design on its own track | release-candidate freeze 15 Jan (cut-list planning date) |
| W4 Harden and launch | 15 Jan – 28 Feb 2027 (launch 12 Mar per the Charter) | fixes only; production readiness review; pen test; staging soak | PRR passed; 28 Feb Release 1 complete |

**Check flow upgrade (§2).** Keep today's gate (PR checks → Mergify queue → qa Works). Add five checks, each from an official source: (1) the nine golden journeys run on every merge batch, (2) a nightly re-walk of every Works capability, including the built AI assists in replay at US$0, (3) a staging smoke after each staging deploy (CloudWatch Synthetics, through the STANDARDS §1 gate), (4) a production readiness review and a protected production environment before go-live, (5) a frozen AI evaluation set for C6.5 and C7.5. Measured reason: 3 of the last 15 merge batches failed (20%, bar 10%) because a PR broke a protected pack its own checks did not run. No gate-file change lands in the demo sprint; U2 lands in W2.

**Names (§3).** Eleven names to change. The big one is the 50-character path `ai-workers/problem-1-pathway-setup-and-form-filling/` (391 live files) and `prototype/studio` (935 live files) → `app/`. Doc-only renames (Lab, Product Studio, Track B, Front office, Case side) go in W2; the path move goes in W3. The product names themselves were decided by P-984, so the Lead applies them.

**Clean-up (§4).** Stage A (records to the private repository, test media out of the tree, unused experiments to history): **1,755 files, 64.8 MB of 315.7 MB tracked (21%)**, Tue 15 Dec, after the demo (the demo sprint needs the queue). Stage B (folder move to `app/` and rename): Sat 19 Dec. Nothing loses facts: git history and the tags keep everything (AGENTS.md rule 8).

**Founder decisions (§5): five**, each with a recommendation. With no answer by the Mon 14 Dec 11:00 re-forecast, the recommendation stands (never block on founder questions).

---

## 1. Work split after 110 (by track, essential first)

Counts by command C1 (§7). "Open" = not Done and not Dropped. Owner = the owner the register gives most rows in that track.

| Track | All rows | Open | Open essential | Open in demo set | Founder steps | Owner | Wave(s) | Dated target |
|---|---:|---:|---:|---:|---:|---|---|---|
| Release 1 capability | 211 | 79 | 30 | 2 | 1 | runtime lane (R1.1, R1.5), qa for Works; Lead shapes the rest | W0, W3 | 110 by 10 Dec ~20:00 (est.); open essential 0 by 15 Jan |
| Pathway Configurator studio | 133 | 17 | 6 | 0 | 0 | forms lane, Lead | W3 | 15 Jan |
| Production look (PL) | 20 | 15 | 15 | 15 | 0 | screens lane | W1 (demo-critical), W2 (rest) | demo-critical by Sat 12 Dec (rehearsal); rest by Wed 16 Dec |
| Investor demo & team-code comparison | 33 | 21 | 21 | 21 | 1 | screens + runtime lanes; evidence lane (Mac) for CMP-DATA; Lead for CMP-REPORT; founder records | W1, W2 | rehearsal Sat 12 Dec; video Sun 13 Dec (fallback Mon 14); CMP-REPORT Wed 16 Dec (est.) |
| Production deploy & outside accounts | 24 | 23 | 23 | 0 | 13 | founder (13 steps), deploy lane | W2–W3 | founder steps 12–20 Dec (register §4); production first create by 15 Jan |
| Best of the team: adopt from the partner build | 37 | 37 | 29 | 0 | 0 | screens lane | W3 | 29 essential by 15 Jan |
| Additional requirements (triage, cut list, P-967 re-sort) | 350 | 290 | 110 | 0 | 0 | Lead shapes; lane by requirement area at shaping | W1 decide, W3 build | cut decided 14 Dec 11:00; essential 110 → 0 by 15 Jan |
| AI workers (guardrailed automation) | 21 | 21 | 12 (now out of Release 1) | 0 | 5 | founder (AI-Q2..Q4 open; AI-Q1 and AI-Q5 answered 10 Dec), runtime lane | after the demo, own track, not in the launch build | Set-up co-pilot design from Thu 17 Dec (§1.2) |
| Lab clean-up (build pipeline) | 73 | 50 | 0 (support) | 0 | 7 | Lead; founder for gate files | W2 (stage A), W3 (stage B) | stage A Tue 15 Dec; stage B Sat 19 Dec |
| **All** | **902** | **553** | **246** | **38** | 27 | | | |

**Pace check (est.).** W1 has 19 demo-critical rows in 3 days, about 6–7 a day, and 12 of them are Not shaped: the Lead shapes them tonight after 110, before builders start. W3 has 234 essential rows minus the demo set = about 196 rows over 30 days, about 7 a day. The P-970 pace is about 12 lane-days a day; at the measured approved → merged median of 21 min (n=17, rolling-flow-plan v2) the queue is not the limit, shaping and qa walks are. The 14 Dec re-forecast replaces this estimate.

### 1.1 The demo cut for Sun 13 Dec (founder: demo in 3–4 days)

The register's demo set has 38 open rows (C1). Not all fit in 3 days. **Demo-critical, W1 (19 rows):** CR-001 R1.1 and CR-005 R1.5 (the 110) · CR-359 PL-16 and CR-345 PL-16b (client words) · CR-347 PL-2 (one-command golden reset) · CR-346 PL-1 (case page under 2 s; 10.4 s today would show on video) · CR-812 IR-2, CR-822 IR-2b, CR-823 IR-2c, CR-824 IR-2d (the Sample seed and finished story) · CR-826 IR-12 (front door) · CR-828 IR-14 (coverage page) · CR-814 IR-4 (get your firm ready) · CR-817 IR-7 (client pages branded) · CR-836 DEMO-DATE · CR-837 DEMO-SCRIPT · CR-838 DEMO-REHEARSAL · CR-839 DEMO-RECORD · CR-830 PL-6 (the video on the golden copy).
**After the demo, W2 (19 rows):** PL-4, PL-5, PL-8, PL-9, PL-10, PL-11, PL-12, PL-13, PL-14, PL-16c, PL-17, P-922, IR-13, IR8-PIN-CHECK, TRUST-N1, A395, N-LIFT, CMP-DATA, CMP-REPORT. Selection: the Lead confirms it in DEMO-DATE; the rule is "the script shows it, or a viewer would notice it missing".

**The demo script carries the AI line the founder set:** the guardrail product live; the three built assists live in replay at US$0 (field mapping C3.1 with review C3.2, document reading C6.5 with Confirm & use, form review C7.5), each proposing and a person deciding; then one closing scene that tells the AI-worker layer as a concept, with the requirement ids it covers, never as a working screen. **New Lead work in W2:** give every register row and triage requirement id that an AI worker will cover the category **"AI worker"** (today: the 21 rows of the AI-workers track and the 15 "Replaced by AI" requirement ids), so the launch count leaves them out openly.

### 1.2 Set-up co-pilot: assessment (founder's candidate first AI worker)

**What it is:** a guided assistant for a firm's set-up in the Pathway Configurator. It asks for what is needed (programs, combinations, the firm's sources), then fills the right set-up screens as proposals a person accepts.

**What already Works on main and would be reused** (qa/CAPABILITIES.md): form finder C11.2 (proposes a combination's forms, downloads only from canada.ca, a person approves) · checklist reading C2.6 · field mapping C3.1 with review C3.2 · drafting C3.4 and the 7-step "Draft questions and documents" run C4.11 into one review queue · PQR picks C4.7 · run controls, Stop and cost limit C11.8, C3.3. Each already writes only through the To review queue.

**What is new:** one panel that asks for the missing items, and an orchestrator that chains those runs in order and points the user to each review. Effort (est., not measured): **3–5 lane-days** (1 screens row for the panel, 1–2 runtime rows for the chain and its state, 1 qa capability walk), plus a STANDARDS §1 check only if a new library is needed (none expected).

**Does a guarded version fit the 13 Dec demo? Recommendation: no new build before the demo.** It would add 3–5 lane-days to a 3-day sprint that already holds 19 rows, and a new capability needs a qa walk to be Works before it can be shown honestly. Instead, the concept scene shows the co-pilot as the chain of the Works runs above, run by hand in replay (C11.2 → C4.11 → C3.1/C3.2 review), labelled "today, step by step; next, one assistant". Build it first after the demo: design Thu 17 Dec, rows shaped by Sat 19 Dec, Works est. by Wed 23 Dec, on its own AI track outside the launch build. This replaces the register's AI-Q5 recommendation (the letter reader).

**Owners by role** (WAY-OF-WORKING): builders run `/next screens|forms|runtime|evidence` one row per PR; qa runs `/qa after-merge` per merge and `/qa capability` per new Partial (P-880); the Lead shapes 2 rows per area ahead (P-800), owns the register and the re-forecast; the founder does the 27 founder steps and the 5 decisions below.

## 2. Release 1 check flow: today and the upgrade

### 2.1 Today (on main eaa1265177)
* **Per PR:** `ci`, `pr-rules`, `pr-suites`, `Claude Approvals` must be green; risky paths need Claude Code Review; gate files are merged by the founder (27 workflows in `.github/workflows`, `.mergify.yml` 621 lines).
* **Merge:** Mergify batches; `item-proof.yml` runs the item's pack and its journey at the `Completes: R1.n` merge.
* **Works:** a capability is Works only on a qa walk recorded in `qa/CAPABILITIES.md`.
* **Watch:** the Enforcer (21 scripted checks every 15 min), demo-update on every merge, `nightly.yml`.
* **Measured weakness:** 3 of 15 batches failed in 6 h (#5845, #5864, #6041; 20%, bar 10%), two because a PR broke a protected regression pack its own checks did not run (rolling-flow-plan v2). The DORA baseline (28 Nov) reads change failure 1% by reverts but 19.8% by red demo-update runs; there is no staging or production smoke as a release check yet.

### 2.2 The upgraded flow

| # | Step | What changes | Source it follows | Measured by | When |
|---|---|---|---|---|---|
| U1 | PR checks | unchanged | GitHub rulesets: required status checks | pr-rules failure rate | today |
| U2 | **Golden-journey regression on every merge batch** | the nine golden journeys (`tests/journeys/`) run in the queue's batch check, sharded, not only the item's own pack | GitHub, "Managing a merge queue" (required checks run on the PR merged with the latest base and earlier entries); Google SRE book, "Testing for Reliability" (smoke tests as a quick first check of critical behaviour) | failed-batch rate < 10%; CI minutes per batch (today about 685 job-min a batch, 3 Dec baseline: re-measure) | W2, Mon 14–Wed 16 Dec (a gate-file change; none lands in the demo sprint) |
| U3 | **Nightly Works re-walk** | every Works capability's journey runs nightly, including the built AI assists (C3.1, C3.2, C6.5, C7.5) in replay at US$0, because the founder requires them to keep working; a red one turns the row back to Partial with the run link | DORA metrics guide (change fail rate and deployment rework rate as stability measures) | Works → Partial count per week | W2 |
| U4 | **Staging smoke as a release check** | after every staging deploy, a canary walks sign-in, one case and one client link; deploy is green only when it passes | AWS CloudWatch Synthetics canaries (scripts that follow customer routes on a schedule); AWS Well-Architected OPS06-BP02 "Test deployments" (validate in production-like pre-production; the page notes it is being moved into the WAF whitepaper) | canary pass rate; time from red to green | W3 (new technology: STANDARDS §1 gate first) |
| U5 | **Release candidate freeze** | from 15 Jan only qa-found fixes merge to the release line | cut-list planning date; DORA (small batches, short lead time) | open rows after freeze = 0 | 15 Jan |
| U6 | **Production readiness review (PRR)** | a written checklist before go-live: alarms (PROD-5), backups and restore (R1.14), secrets (R1.15), pen test (GTM-2), runbook, rollback | AWS Well-Architected, "Operational Readiness Reviews (ORR)" (self-assessment checklists from past incidents, across the lifecycle) | every checklist line with evidence | W4, before 28 Feb |
| U7 | **Protected production deploy** | GitHub environment `production` with the founder as required reviewer (PROD-4) | GitHub, "Managing environments for deployment" (required reviewers, wait timers, branch limits) | each production deploy has its approval record | W3 (PROD-4, 15 Dec) |
| U8 | **AI release check** | a frozen evaluation set for document reading (C6.5) and form review (C7.5) re-runs on any model change and before launch (AI-EVAL); these assists ship in Release 1, AI workers do not | R1.99 (a model change means proving C6.5 and C7.5 again) | eval score per model | after AI-Q3 |
| U9 | **DORA five, weekly** | `tools/measures.py --days 7` each Monday, each side on its own (cto-review) | DORA metrics guide (five metrics incl. rework rate; it warns against comparing teams in different contexts) | the five values | weekly from 14 Dec |
| U10 | **Builder in GitHub Actions (pilot)** | one row built by the Claude Code action through the same gate (LAB-AUT-6) | Claude Code docs, "Claude Code GitHub Actions" | the row merges with no extra founder click | 15–16 Dec |

Not proposed: a second review agent or new custom scripts. The lab clean-up rule (3 Dec) stays: switch on documented built-ins, remove custom code, no new script without a founder question.

## 3. Names to change

Blast radius by command C3 (§7). "Live" = instruction files, top-level product records, rules, tools, app code and tests, pipeline; history, screens and qa reports are left as written (they are the record). On screen the app already reads "ExpatReady · Content / Cases / Console" (P-926); none of the names below appear in `web/src` except the path, through 4 import or test files.

| # | Old | New | Why | Files (all / live / on screen) | When |
|---|---|---|---|---|---|
| N1 | `ai-workers/problem-1-pathway-setup-and-form-filling/` | repository root folders (`app/`, `records/`, `rules/`, `design/`, `reference/`) per stage-6 move list | 50 characters that describe nothing; one product now | 948 / 391 / 4 | stage B, 19 Dec |
| N2 | `prototype/studio` | `app/` | it is the Release 1 product, not a prototype | 1,147 / 935 / 4 | stage B, with N1 |
| N3 | `prototype/p1`, `p2`, `p5`, `expected` | `reference/form-inventories/`, `packages/ai-spend/` + `app/fixtures/p2/`, `app/engine/reader/`, `app/fixtures/expected/` | opaque names; the move list §1 rows 3–7 | in N1 | stage B |
| N4 | "Product Studio" | **Pathway Configurator** | PRODUCT.md (P-984) | 358 / 89 / 0 | W2 docs |
| N5 | "Lab" for anything but the pipeline; "lab register" | **build pipeline**; "pipeline register" | PRODUCT.md: "Lab" means only the build pipeline; the register track is "Lab clean-up (build pipeline)" | 88 / 78 / 0; 35 / 30 / 0 | W2 docs |
| N6 | "Front office" | **Case workspace** (staff) and **Client link** (client) | P-984 module names | 53 / 45 / 0 | W2 docs |
| N7 | "Case side" | **Case workspace** | P-984 | 38 / 33 / 0 | W2 docs |
| N8 | "Track B", "Track C" | the register's track names | the register replaces the two-track plan | 110 / 99 / 0 | W2 docs |
| N9 | numbered session names ("Lead 92", "Founder desk 22") in live rules | role only: **the Lead**, **the Founder desk**; numbers only in `CURRENT-LEAD.md` and session titles | names go stale every hand-over; 0 live files carry "Lead 8x/9x" today, keep it so | "Founder desk" 219 / 217 / 0 (the role word stays; only numbers go) | standing rule |
| N10 | "Solution 1" and the root `solution-1-one-pager*.html` | history | October work; the tag `history/pre-cleanup-2026-11` holds it | 31 / 4 / 0 | stage A |
| N11 | process ID prefixes (P-, A-, LR-, OS-, ENF-, G-) in new rows | keep existing ids (rows are never renumbered); new product rows use the register's **CR-** ids; process codes only in DECISIONS | records-files-inventory 3 Dec: 81% of tagged decision rows are workflow; the register gives one id per promise | not counted: ids are kept, not changed | from 14 Dec |

**Highest risk:** N1/N2. 23 of the 48 hook commands in `.claude/settings.json` name `product/tools`, and several exit silently when the file is missing (stage-6 move list §1 row 15), so a missed path switches a guard off without a red. Stage B therefore runs with an empty queue, a pure `git mv` PR first, references in the next PR, old-path stubs for 7 days, and a check that each of the 23 hooks fires. The settings file and `.github/**` are gate files: the founder merges them.

## 4. Repository clean-up

Measured by command C2 (§7) on eaa1265177: **15,280 tracked files, 315.7 MB.** Groups are counted once each, in this order.

| Stage | What | Files | MB | Where it goes | How facts are kept |
|---|---|---:|---:|---|---|
| A1 | Lead records: `STATE.md`, `history/`, `lanes/`, `inbox/`, `reports/`, `ops/`, `RESUME-ON-NEW-ACCOUNT.md`, `SECOND-MAC.md` | 1,387 | 27.7 | expat-ready/private `xpatready/product/` (PS-1a copy, PS-1b readers re-pointed, PS-1c delete here) | private copy first; `tools/records-dir.sh` reads it; rollback `git revert -m 1` of PS-1c (PRIVATE-RECORDS.md) |
| A2 | test media under `product/` (png, jpg, webm, mp4, zip) | 258 | 27.7 | stays in git history; new runs upload as Actions artifacts instead of committing | the review and break-report texts stay; each moved image is listed in a manifest with its last commit |
| A4 | unused experiments and October one-pagers: `prototype/evidence-lane/` (stage-6 list row 8), root `solution-1-one-pager*.html` | 110 | 9.4 | tag `history/pre-cleanup-2026-11` and git history | zero-reference check first (no workflow, tool, app or test names them) |
| A3 | dated plans and dashboards in `design/`, `cockpit/`, `night/` | 558 | 10.9 | `product/history/` (or private, if Lead-only) | same repo, so 0 MB win; the win is what agents read. Which files are still living: not measured file by file (the Lead marks them) |
| B | folder move and rename (N1–N3), 4,249+ files | — | 0 | stage-6 move list | `git mv` only, history follows with `--follow` |
| Keep | app (with `p1`, `p2`, `p3` c1-v3, `p5`, `expected`), packages, official sources, requirement copy | 6,060 | 175.4 | — | — |

**Size win of stage A: A1 + A2 + A4 = 1,755 files, 64.8 MB, 21% of the tracked tree.** The clone's history does not shrink: rewriting history is forbidden (AGENTS.md rules 1 and 8), so the win is the checked-out tree, CI checkout time and what agents search. CI checkout time before and after: not measured; measure it in the stage-A PR.

**When.** Stage A: **Tue 15 Dec**, after the demo, with the queue empty (P-674), records only, no app path changes. Before the demo the queue belongs to the 19 demo-critical rows. Stage B: **Sat 19 Dec**. Doing stage B before the demo would put a 391-file path change and 23 hook paths under the demo sprint for no demo gain.

**Order in each stage:** one pure move PR, one reference PR, re-measure with C2, then delete only what the zero-reference check clears. Every PR is records or pipeline and goes through the normal gate; gate files go to the founder.

## 5. Founder decisions (five, each with a recommendation)

Already decided on 10 Dec, not asked again: the demo date (3–4 days), no AI workers in the demo or launch build, the built AI assists stay, the "AI worker" category, the AI layer after the demo, and the Set-up co-pilot as the candidate first AI worker. The product names were decided by P-984; the Lead applies them (§3).

| # | Decision | Recommendation | Why |
|---|---|---|---|
| D1 | The demo cut: the 19 demo-critical rows of §1.1 for Sun 13 Dec, the other 19 demo-set rows after it; then E1 (the essential split, 234 open rows without the AI-worker rows) at the Mon 14 Dec 11:00 re-forecast | **Yes to both** | 38 rows do not fit 3 days at the measured pace; the 19 are what the script shows or a viewer would miss |
| D2 | Set-up co-pilot: build before the demo, or show it as a concept from the Works runs and build it first after | **Concept in the demo; build from Thu 17 Dec (est. Works Wed 23 Dec)** | 3–5 lane-days (est.) do not fit a 3-day sprint, and a screen shown to investors must be Works first; the chained Works runs show the idea honestly |
| D3 | Clean-up dates: stage A Tue 15 Dec, stage B (folder move and rename) Sat 19 Dec | **Yes, both after the demo** | stage A is records only (64.8 MB, 21%), but the demo sprint needs the queue; stage B touches 391 live files and 23 hook paths |
| D4 | Check flow: golden journeys on every merge batch (U2) in W2, and a staging canary (U4, a new AWS service through the STANDARDS §1 gate) in W3 | **Yes to both, none in the demo sprint** | 20% failed batches against a 10% bar; a gate-file change mid-sprint risks the demo; the CI cost per batch is measured in the U2 PR |
| D5 | Dates: 28 Feb 2027 (P-958) and 12 Mar 2027 (Program Charter V2) | **28 Feb = Release 1 complete and production ready (PRR passed); 12 Mar = go-live with the first firm** | the two records disagree; this keeps both dates with one meaning each and gives the PRR and pen test 12 days (AGENTS.md rule 2: a conflict goes to the founder) |

## 6. What this plan does not decide
* Which rows are dropped: the Lead, row by row, at the 14 Dec re-forecast (114 stale rows listed in the register).
* The AI-worker questions AI-Q2..Q4 (data region, launch model, live-AI switch and cap): the register §7 carries them. AI-Q1 (no AI workers in the demo or launch) and AI-Q5 (Set-up co-pilot first) were answered on 10 Dec.
* Immigration values: unchanged rule (AGENTS.md rule 4); legal points remain "Unconfirmed: no counsel".

## 7. Commands (re-run, each exits 0)

Read the register from PR #6216's head (or from main once it merges): `git fetch origin refs/pull/6216/head`.

**C1: register counts by track**
```
git show 6447a254db:ai-workers/problem-1-pathway-setup-and-form-filling/product/design/completion-register.csv | python3 -I -c "
import csv,sys,collections as C
r=list(csv.DictReader(sys.stdin));op=lambda x:x['Status'] not in('Done','Dropped')
ess=lambda x:x['Essential'].startswith('yes')
t=C.defaultdict(lambda:[0,0,0,0,0])
for x in r:
  a=t[x['Track']];a[0]+=1;a[1]+=op(x);a[2]+=op(x) and ess(x);a[3]+=op(x) and x['Demo-ready set']=='yes';a[4]+=op(x) and x['Status']=='Founder step'
for k,v in t.items():print(f'{k}|all {v[0]}|open {v[1]}|open essential {v[2]}|open demo-set {v[3]}|founder steps {v[4]}')
print('TOTAL open',sum(op(x) for x in r),'open essential',sum(op(x) and ess(x) for x in r),'open demo',sum(op(x) and x['Demo-ready set']=='yes' for x in r))
"
```

**C2: clean-up groups by size**
```
git ls-tree -r -l eaa1265177 | python3 -I -c "
import sys
P='ai-workers/problem-1-pathway-setup-and-form-filling/'
G={'A1 records to private (PS-1c)':['product/STATE.md','product/history/','product/lanes/','product/inbox/','product/reports/','product/ops/','product/RESUME-ON-NEW-ACCOUNT.md','product/SECOND-MAC.md'],
'A2 test media out of the tree (png/jpg/webm/mp4/zip under product/)':['MEDIA'],
'A3 dated plans and dashboards to history':['product/cockpit/','product/night/','product/design/'],
'A4 unused experiments and root one-pagers':['prototype/evidence-lane/','solution-1-one-pager'],
'Keep: app, packages, sources the app reads':['prototype/studio/','prototype/p3/','prototype/p1/','prototype/p2/','prototype/p5/','prototype/expected/','packages/','official-sources/','domain/']}
n={k:0 for k in G};s={k:0 for k in G};N=T=0
for l in sys.stdin:
  m,p=l.rstrip('\n').split('\t',1);z=m.split()[3];z=int(z) if z!='-' else 0;N+=1;T+=z
  q=p[len(P):] if p.startswith(P) else p
  for k,v in G.items():
    if (v==['MEDIA'] and q.startswith('product/') and q.lower().endswith(('.png','.jpg','.jpeg','.webm','.mp4','.zip'))) or any(q.startswith(x) for x in v if x!='MEDIA'):n[k]+=1;s[k]+=z;break
print(f'tracked: {N} files, {T/1e6:.1f} MB')
for k in G:print(f'{k}: {n[k]} files, {s[k]/1e6:.1f} MB')
"
```

**C3: name blast radius**
```
python3 -I -c "
import subprocess as S
R='eaa1265177';P='ai-workers/problem-1-pathway-setup-and-form-filling/'
LIVE=['.claude','.github','.mergify.yml','.githooks','CLAUDE.md','AGENTS.md','REVIEW.md','CONTRIBUTING.md','packages',P+'product/*.md',P+'product/rules',P+'product/tools',P+'prototype/studio/api',P+'prototype/studio/web/src',P+'prototype/studio/engine',P+'prototype/studio/tests',P+'prototype/studio/deploy']
def n(pat,flag,paths):
  o=S.run(['git','grep','-l','-I',flag,'-e',pat,R,'--']+paths,capture_output=True,text=True).stdout
  return len(o.splitlines())
for pat,flag in [('problem-1-pathway-setup-and-form-filling','-F'),('prototype/studio','-F'),('Product Studio','-F'),(r'\bLab\b','-P'),('lab register','-F'),('Founder desk','-F'),('Strategy desk','-F'),('Track B','-F'),('Front office','-F'),('Case side','-F'),('Solution 1','-F')]:
  print(f'{pat}: all {n(pat,flag,[\".\"])} files, live {n(pat,flag,LIVE)} files, on screen (web/src) {n(pat,flag,[P+\"prototype/studio/web/src\"])}')
"
```

Other figures come from files on main, named where used: rolling-flow-plan v2 (batches, median 21 min), `design/dora-baseline-2026-11-28.md`, `design/repo-cleanup-stage6-move-list-2026-12-07.md` (23 hook commands, 4,249 app files), `design/lab-cleanup-checklist-2026-12-03.md` (685 job-min a batch), `design/records-files-inventory-2026-12-03.md` (81% workflow rows). Workflow count: `ls .github/workflows | wc -l` (27); `.mergify.yml`: `wc -l` (621).

Official sources (read 10 Dec 2026): dora.dev/guides/dora-metrics-four-keys/ · docs.github.com "Managing a merge queue" and "Managing environments for deployment" · docs.aws.amazon.com CloudWatch Synthetics canaries, Well-Architected OPS06-BP02 "Test deployments", and "Operational Readiness Reviews (ORR)" · sre.google/sre-book/testing-reliability/ · code.claude.com/docs/en/github-actions.
