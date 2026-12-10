# After the 110: work split, check flow upgrade, names and repository clean-up

Founder, typed 10 Dec 2026 ~05:4x IST via Founder desk 22: "after the 110, divide everything, have a clear plan, upgrade our Release 1 check flow; if we need to change any names, and when we do the clear repo clean-up, identify all of that; guide me and recommend". Written by a records session for the current Lead (owner from here). **Plan only: nothing is moved, renamed or deleted by this PR.**

Measured from `origin/main` **eaa1265177** (read 05:33 IST 10 Dec) and the completion register on PR #6216 head **6447a254db**. Every number has its command in §7; estimates say "est."; what was not measured says so.

## One page

**Where we are.** Release 1 Works 108/110 (R1.1 and R1.5 Partial; 110 est. ~20:00 IST today, rolling-flow-plan v2). The completion register holds 902 rows: **553 open**, of which **246 are essential** and **38 are in the demo-ready set**. P-968 holds builders until 110.

**The split (§1).** Nine tracks, four waves, one owner per track:

| Wave | Dates (IST) | Goal | Exit measure |
|---|---|---|---|
| W0 Close | Thu 10 Dec | 110/110 | qa Works on R1.1 and R1.5 |
| W1 Decide and tidy | Fri 11 – Mon 14 Dec 11:00 | essential cut decided; records clean-up stage A; names in the docs | E1 answered; 553 → 492 open (register burn-down) |
| W2 Demo | Mon 14 – Fri 18 Dec | demo-ready set 38 → 0; rehearsal Thu 17 Dec; video Fri 18 Dec (DEMO-DATE, Lead confirms) | 0 open demo rows; video in the private home |
| W3 Essential build | Sat 19 Dec – Fri 15 Jan 2027 | essential open 246 → 0; production stood up; folder move and rename (stage B) | release-candidate freeze 15 Jan (cut-list planning date) |
| W4 Harden and launch | 15 Jan – 28 Feb 2027 (launch 12 Mar per the Charter) | fixes only; production readiness review; pen test; staging soak | PRR passed; 28 Feb Release 1 complete |

**Check flow upgrade (§2).** Keep today's gate (PR checks → Mergify queue → qa Works). Add four checks, each from an official source: (1) the nine golden journeys run on every merge batch, (2) a nightly re-walk of every Works capability, (3) a staging smoke after each staging deploy (CloudWatch Synthetics, through the STANDARDS §1 gate), (4) a production readiness review and a protected production environment before go-live. Measured reason: 3 of the last 15 merge batches failed (20%, bar 10%) because a PR broke a protected pack its own checks did not run.

**Names (§3).** Eleven names to change. The big one is the 50-character path `ai-workers/problem-1-pathway-setup-and-form-filling/` (391 live files) and `prototype/studio` (935 live files) → `app/`. Doc-only renames (Lab, Product Studio, Track B, Front office, Case side) go first in W1; the path move goes in W3.

**Clean-up (§4).** Stage A (records to the private repository, test media out of the tree, unused experiments to history): **1,755 files, 64.8 MB of 315.7 MB tracked (21%)**, Sat 12 Dec. Stage B (folder move to `app/` and rename): Sat 19 Dec, after the demo. Nothing loses facts: git history and the tags keep everything (AGENTS.md rule 8).

**Founder decisions (§5): five**, each with a recommendation. With no answer by the Mon 14 Dec 11:00 re-forecast, the recommendation stands (never block on founder questions).

---

## 1. Work split after 110 (by track, essential first)

Counts by command C1 (§7). "Open" = not Done and not Dropped. Owner = the owner the register gives most rows in that track.

| Track | All rows | Open | Open essential | Open in demo set | Founder steps | Owner | Wave(s) | Dated target |
|---|---:|---:|---:|---:|---:|---|---|---|
| Release 1 capability | 211 | 79 | 30 | 2 | 1 | runtime lane (R1.1, R1.5), qa for Works; Lead shapes the rest | W0, W3 | 110 by 10 Dec ~20:00 (est.); open essential 0 by 15 Jan |
| Pathway Configurator studio | 133 | 17 | 6 | 0 | 0 | forms lane, Lead | W3 | 15 Jan |
| Production look (PL) | 20 | 15 | 15 | 15 | 0 | screens lane | W2 | 0 open by Thu 17 Dec (rehearsal) |
| Investor demo & team-code comparison | 33 | 21 | 21 | 21 | 1 | screens + runtime lanes; evidence lane (Mac) for CMP-DATA; Lead for CMP-REPORT; founder records | W2 | rehearsal Thu 17 Dec; video Fri 18 Dec; CMP-REPORT Mon 21 Dec (est.) |
| Production deploy & outside accounts | 24 | 23 | 23 | 0 | 13 | founder (13 steps), deploy lane | W1–W3 | founder steps 12–20 Dec (register §4); production first create by 15 Jan |
| Best of the team: adopt from the partner build | 37 | 37 | 29 | 0 | 0 | screens lane | W3 | 29 essential by 15 Jan |
| Additional requirements (triage, cut list, P-967 re-sort) | 350 | 290 | 110 | 0 | 0 | Lead shapes; lane by requirement area at shaping | W1 decide, W3 build | cut decided 14 Dec 11:00; essential 110 → 0 by 15 Jan |
| AI workers (guardrailed automation) | 21 | 21 | 12 | 0 | 5 | founder (AI-Q1..Q5), runtime lane | W1 decide; build after Release 1 (P-967) | questions at the next typed turn; first worker after 28 Feb |
| Lab clean-up (build pipeline) | 73 | 50 | 0 (support) | 0 | 7 | Lead; founder for gate files | W1 (stage A), W3 (stage B) | stage A Sat 12 Dec; stage B Sat 19 Dec |
| **All** | **902** | **553** | **246** | **38** | 27 | | | |

**Pace check (est.).** W3 has 246 essential rows minus the demo set's 38 = about 208 rows over 27 days, about 8 a day. The P-970 pace is about 12 lane-days a day; at the measured approved → merged median of 21 min (n=17, rolling-flow-plan v2) the queue is not the limit, shaping and qa walks are. The 14 Dec re-forecast replaces this estimate.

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
| U2 | **Golden-journey regression on every merge batch** | the nine golden journeys (`tests/journeys/`) run in the queue's batch check, sharded, not only the item's own pack | GitHub, "Managing a merge queue" (required checks run on the PR merged with the latest base and earlier entries); Google SRE book, "Testing for Reliability" (smoke tests as a quick first check of critical behaviour) | failed-batch rate < 10%; CI minutes per batch (today about 685 job-min a batch, 3 Dec baseline: re-measure) | W1, before the demo |
| U3 | **Nightly Works re-walk** | every Works capability's journey runs nightly; a red one turns the row back to Partial with the run link | DORA metrics guide (change fail rate and deployment rework rate as stability measures) | Works → Partial count per week | W2 |
| U4 | **Staging smoke as a release check** | after every staging deploy, a canary walks sign-in, one case and one client link; deploy is green only when it passes | AWS CloudWatch Synthetics canaries (scripts that follow customer routes on a schedule); AWS Well-Architected OPS06-BP02 "Test deployments" (validate in production-like pre-production; the page notes it is being moved into the WAF whitepaper) | canary pass rate; time from red to green | W3 (new technology: STANDARDS §1 gate first) |
| U5 | **Release candidate freeze** | from 15 Jan only qa-found fixes merge to the release line | cut-list planning date; DORA (small batches, short lead time) | open rows after freeze = 0 | 15 Jan |
| U6 | **Production readiness review (PRR)** | a written checklist before go-live: alarms (PROD-5), backups and restore (R1.14), secrets (R1.15), pen test (GTM-2), runbook, rollback | AWS Well-Architected, "Operational Readiness Reviews (ORR)" (self-assessment checklists from past incidents, across the lifecycle) | every checklist line with evidence | W4, before 28 Feb |
| U7 | **Protected production deploy** | GitHub environment `production` with the founder as required reviewer (PROD-4) | GitHub, "Managing environments for deployment" (required reviewers, wait timers, branch limits) | each production deploy has its approval record | W3 (PROD-4, 15 Dec) |
| U8 | **AI release check** | a frozen evaluation set for document reading (C6.5) and form review (C7.5) re-runs on any model change (AI-EVAL) | R1.99 (a model change means proving C6.5 and C7.5 again) | eval score per model | after AI-Q3 |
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
| N4 | "Product Studio" | **Pathway Configurator** | PRODUCT.md (P-984) | 358 / 89 / 0 | W1 docs |
| N5 | "Lab" for anything but the pipeline; "lab register" | **build pipeline**; "pipeline register" | PRODUCT.md: "Lab" means only the build pipeline; the register track is "Lab clean-up (build pipeline)" | 88 / 78 / 0; 35 / 30 / 0 | W1 docs |
| N6 | "Front office" | **Case workspace** (staff) and **Client link** (client) | P-984 module names | 53 / 45 / 0 | W1 docs |
| N7 | "Case side" | **Case workspace** | P-984 | 38 / 33 / 0 | W1 docs |
| N8 | "Track B", "Track C" | the register's track names | the register replaces the two-track plan | 110 / 99 / 0 | W1 docs |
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

**When.** Stage A: **Sat 12 Dec**, after 110, with the queue empty (P-674), records only, no app path changes, so the demo is not at risk. Stage B: **Sat 19 Dec**, the day after the video. Doing stage B before the demo would put a 391-file path change and 23 hook paths under the demo week for no demo gain.

**Order in each stage:** one pure move PR, one reference PR, re-measure with C2, then delete only what the zero-reference check clears. Every PR is records or pipeline and goes through the normal gate; gate files go to the founder.

## 5. Founder decisions (five, each with a recommendation)

| # | Decision | Recommendation | Why |
|---|---|---|---|
| D1 | Accept the register's essential split (E1): 246 open essential rows, the rest after the demo or dropped by the Lead at the re-forecast | **Yes, at the Mon 14 Dec 11:00 re-forecast** | 553 open rows cannot all finish by the 15 Jan freeze at about 8 rows a day; the 246 cover the 110, the demo, production, the adopt rows and every golden journey |
| D2 | Clean-up dates: stage A Sat 12 Dec, stage B (folder move and rename) Sat 19 Dec | **Yes, B after the demo** | stage A is records only (64.8 MB, 21%) and safe before the demo; stage B touches 391 live files and 23 hook paths, a silent-guard risk in demo week |
| D3 | Names: `app/` for the product folder; Pathway Configurator, Case workspace, Client link everywhere; "Lab" only for the pipeline; no session numbers in live rules | **Yes, all of N1–N11** | one name per thing (PRODUCT.md, P-984); docs first in W1, paths in stage B |
| D4 | Check flow: golden journeys on every merge batch (U2) and a staging canary (U4, a new AWS service through the STANDARDS §1 gate) | **Yes to both; U2 before the demo** | 20% failed batches against a 10% bar, caused by packs PR checks did not run; the CI cost per batch must be measured in the U2 PR and stays within the Enterprise runner limit |
| D5 | Dates: 28 Feb 2027 (P-958) and 12 Mar 2027 (Program Charter V2) | **28 Feb = Release 1 complete and production ready (PRR passed); 12 Mar = go-live with the first firm** | the two records disagree; this keeps both dates with one meaning each and gives the PRR and pen test 12 days (AGENTS.md rule 2: a conflict goes to the founder) |

## 6. What this plan does not decide
* Which rows are dropped: the Lead, row by row, at the 14 Dec re-forecast (114 stale rows listed in the register).
* The AI-worker questions AI-Q1..Q5: the register §7 carries them with their own recommendations.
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
