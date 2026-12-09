## 5. Team-code comparison: method

**The founder's ask (10 Dec):** compare our build with the partner team's code, to show what each took to build. Rows CMP-METHOD (this section), CMP-DATA and CMP-REPORT in §7.

**Rules this follows** (the `cto-review` skill, P-515, P-527): read-only on both sides; **teams, never people** (no person's name, count or ranking anywhere, only team totals); every number has its query or script and its sample; a number we cannot measure is written **"not measured: <why>"**, never estimated; proxies are labelled "(proxy)". DORA's own guidance says its delivery metrics are not for ranking teams, so §5.2 shows each side against the DORA bands on its own. The like-for-like comparison is §5.1: the same features, and what each side spent to reach them.

**A fair comparison needs the same scope on both sides.** The partner team builds the whole platform from its own requirement set; we built the Release 1 rows against the same requirement ids (`design/requirements-triage-2026-12-08/triage.csv`). So every comparison is made **per requirement id or per capability that both sides claim**. It is never "our 110 against their whole product".

### 5.1 What we will measure

| # | Measure | Ours: source | Theirs: source | Status today |
|---|---|---|---|---|
| M1 | Lines of code by language, excluding generated files, lock files, vendored code and tests (tests counted apart) | `git ls-files` on main + a counter such as `cloc` (new tool: STANDARDS §1 gate) | newest read-only capture under `code/` (two repositories, front end and API; **newest capture is 28 Oct 2026, six weeks old**, so it must be refreshed read-only first) | not measured: capture stale; tool not yet through the gate |
| M2 | Features that work: requirement ids at Works, measured the same way on both sides (a person can do it end to end on a running copy) | `qa/CAPABILITIES.md` (qa verdicts) and the `Source:` ids on each row | their running build, or a read-only walk of their staging if we are given access; else their own release cards marked Built (labelled "(their claim, not tested by us)") | not measured: no access to a running copy of theirs |
| M3 | Calendar time from first commit to today, and to each feature | first commit on our main; merge dates of each capability's PRs | first commit in the capture; their PR merge dates (GitHub, read-only, P-527) | ours measurable; theirs not measured: the capture is a shallow clone (one commit), so the full history needs a read-only API read |
| M4 | Delivery flow, each side on its own against the DORA bands: deployment frequency, lead time (proxy), change failure (proxy), time to restore, rework rate | `tools/measures.py --days 28`, `design/dora-baseline-2026-11-28.md` | GitHub API, read-only (`cto-review` reads) | ours measurable; theirs not measured this run; band not checked this run |
| M5 | People and cost: team-level person-months and spend | the founder's own figures for our spend (AI plan, cloud, GitHub; `design/accounts-register.md`), team-level only | only if a source states it: the 2 Nov Drive snapshot's techno-functional files (RFP, ADR; the 8 Dec snapshot has them in the Drive trash) or the founder's own contract figures, team-level only | not measured: no team-level figure found in the 8 Dec requirement files; the founder supplies it or it stays unmeasured |
| M6 | Lift readiness: how many of the team's own quality gates our code passes | row N-LIFT (run their gates on our code, Mac, read-only) | their gate configuration in the capture | not measured: N-LIFT is Ready, not run |
| M7 | Quality evidence on each side: automated test count, line coverage, open security alerts | `ci` and DD-2 coverage once built; CodeQL / Dependabot alerts | the capture's tests and coverage config; alerts not visible to us | ours partly measurable (coverage waits DD-2); theirs: test count measurable from the capture, alerts not measured: no access |

### 5.2 How it is reported
* One **private** one-pager for the founder (CMP-REPORT), in the private home, with every number's source and date, and "not measured" where it is.
* Per shared requirement id: built by us (Works, date) · built by them (their status, date, "their claim" or "tested") · lines and calendar days each side spent on it where it can be split.
* DORA five shown **each side against the bands, never ranked side by side**.
* A neutral share version is written only if the founder asks; sending it is his act (cto-review). No individual is named, counted or ranked.

### 5.3 Steps (rows in §7)
1. **CMP-DATA** (evidence lane on the Mac, read-only): refresh the capture into a **new** `code/<repo>@<sha>-<date>/` folder (never overwrite), run M1, M3, M6 and M7 by script, read M4 from the GitHub API with the founder's read-only access, record the commands. Owner: evidence lane. Depends on N-LIFT and on the new counting tool passing the STANDARDS §1 gate.
2. The founder gives the team-level spend and size figures for M5, or they stay "not measured".
3. **CMP-REPORT** (Lead): the private page, then the founder decides what, if anything, is shared.
