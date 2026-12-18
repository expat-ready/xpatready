Title: pipeline: ENFORCE-FINISH-FIRST 3/5 — a 6th build-lane start is refused (lane-preflight hook and the desk's night plan; P-1093, P-1090)

## What and why
Founder P-1093 ("Yes, finish-first"): **at most 5 build lanes**; reviews, qa and fixes to a red main (P-214) stay outside the cap. P-1090: by tool, not text. Lanes start in two places, and both now refuse a 6th build start:

* `product/tools/build-lane-cap.py` (new): a **build brief** names `/next screens|forms|runtime` or has `Kind: build`; **exempt only by a line that says so**: a `Kind:` or `Tag:` line naming review, qa, evidence, main-red or P-214, or a first line starting `/qa` or `/next evidence`. A rule cited in passing ("(P-214)", "the /qa lane retests", "the screen-reviewer") never exempts. Running build lanes are counted from the Founder desk's `sessions-live.json` (the file enforcer.sh C16 reads; same reader, same 20-minute activity window and title rules, minus review/evidence/P-214 titles). The file must be **fresh (≤20 min)**: missing, unreadable or older → the build start is refused with **"refresh first"**, never counted as 0. `BUILD_LIVE` names another file (a cloud Lead).
* `lane-preflight.sh --hook` (the start_session/create_session hook the Lead and the desk go through): the cap runs first, fails closed (a crash refuses).
* `night-list.py plan` (the desk's night go): a build row takes a free slot in row order; a build row past the free slots, or every build row on a stale file, prints `REFUSED: row <#> (...): <reason>` instead of its plan line, and plan exits 1. The desk quotes it to the Lead (its rule 3: never routed around). `night-list.py started` applies the same rule to rows not started: a build row the cap holds now prints `HELD (P-1093): row <#>` and is not a MISSED START, so the desk's red never asks it to route around the cap.
* `ci.yml`: `check-build-lane-cap.sh` joins the tools' list (`check-night-list.sh` is already there).

## Done when, with evidence
Run in this lane's cloud copy, branch from origin/main `627327e553`:
* `bash product/tools/check-build-lane-cap.sh` → **exit 0**, 18 passed, 0 failed, through the real hook: 5 build lanes → a 6th build start **denied** ("5 build lanes are running (cap 5"); 4 → the 5th passes this rule; 25-min-old file and no file → denied "refresh first"; with 5 running a fix tagged `Tag: P-214`, a `/qa` start, and (stale file) a review start pass this rule; P-214 cited in passing is refused; **fail open for P-214 and Lead starts (Lead 15's read):** the script crashing (`BUILD_CAP=abc`) denies a plain build start ("could not run", ValueError) but lets a Lead start and a P-214 start go on with a `WARNING (P-1093, Lead 15)` line; no sessions-live.json lets a P-214 build start go on with the WARNING and a Lead start that names `/next screens` go on (a Lead start is never a build); `build-lane-cap.py --self-test` 25 PASS (exit 0; new: no file or a stale file → a P-214 brief allowed with a WARNING; a Lead start is `lead`, never a build; with a fresh file P-214 in passing still counts; a planted crash inside the judge → P-214 and Lead allowed with a WARNING, a plain build refused), including **the repository's own 84 build briefs under design/briefs/** all classified build** and four briefs that name P-214, /qa or screen-reviewer in passing.
* Mutation: the same test against main's `lane-preflight.sh` → **3 failed** (exit 1); the self-test with round 1's loose exemption → 3 FAIL.
* `bash product/tools/check-night-list.sh` → **exit 0**, 54 passed: new cases "started: the row plan refused is HELD (P-1093), not missed; exit 0", "started: with a free slot the unstarted build row is a MISSED START again", "plan refuses a build row while 5 build lanes run, exit 1", "plan lists the build row while 4 run", "refuses on a 25-minute-old file: refresh first", "lists a P-214 build row while 5 run".
* `ci-and-lists.mjs` exit 0, `check-docs.sh` exit 0, `check-write-token.sh` exit 0.

Mutation: see above.
Duplicate check: searched BACKLOG*.md, open PRs (gh), main's tools: lab-cap.py's start refusals were removed on 16 Dec (report lines only), start-cap-guard.py caps starts per typed turn (10), not lanes; enforcer.sh C16 counts ≥5 building lanes as a floor, not a cap; none.
Docs read: none (no new library API).
Explainer: when 5 build lanes are running, starting another `/next screens|forms|runtime` lane is refused with the count; finish or end one first. A main-red fix (a `Tag: P-214` line), a review, qa or evidence lane (a `Kind:` line, or a brief that starts `/qa`) still starts.

## Review
* Round 2 (`98c95d2`): Changes. I1 (a first line starting "Lead <n>" skipped the cap) fixed: a Lead start is only a first line `/lead`, `/desk` or `Resume as Lead`, or a `Kind: lead` line, and never with `/next screens|forms|runtime` on the first line; tests: `Lead 15's read: /next runtime R12` at 5 lanes → refused, and on a crash → denied. I2 (with no fresh file, P-214 anywhere opened it; 20 of 84 real build briefs cite it) fixed: fail-open needs P-214 on the first line or a `Kind:`/`Tag:` line; tests: P-214 below the first line, no file → refused "refresh first", crash → denied; corpus: no file → every real build brief without P-214 on its first line refused. N1 word edges `[A-Za-z0-9_]` in Python and shell; N2 night-list's fallback mirrors open_ok incl. `Kind: lead`. Mutations: the loose P-214 rule back → 2 FAIL; `Lead <n>` back → 1 FAIL.
* Lead 15 read of `6460aa05` (Major): a crash or a missing sessions file refused every start, P-214 and Lead ones included. Fixed: `hook` exits 0 allowed / 3 refused / other = crashed; inside the script any exception, and outside it (lane-preflight.sh) any other exit, fails open only for a Lead start (first line `/lead`, `/desk`, `Resume as Lead`, `Lead <n>`, or `Kind: lead`) or a brief naming P-214, with a WARNING on stderr and as the hook's `systemMessage` when the start is allowed; any other build start is still refused. With the lanes uncounted (file missing, stale, unreadable) a P-214 brief goes on with the WARNING. With a fresh file the strict exemption is unchanged. night-list.py's plan does the same (WARNING to stderr; a broken build-lane-cap.py holds only the other build rows).
* Round 1 (`5cd357e`): Changes. I1 (P-214 and screen-reviewer anywhere exempted 21 of 84 real build briefs) fixed: exemptions only by a `Kind:`/`Tag:` line or the first line, corpus test added. I2 (`started` reported a held row as MISSED START) fixed: HELD (P-1093), tested. N1 test renamed; N2 fail-closed case added (it also denies a non-build start: acceptable, a broken guard refuses).

## Risk
* Medium: a start from a copy with no fresh `sessions-live.json` (a cloud Lead, or the desk late on its refresh) refuses build starts until the file is refreshed, as the brief asks ("else refuse with refresh first"); a Lead start or a brief naming P-214 goes on with a WARNING. A non-build start is never affected. night-list.py's fail-open when build-lane-cap.py cannot be loaded is not covered by a test (check-night-list.sh 54 passed covers the counted paths).
* Titles decide which running sessions are build lanes: a build lane titled "review …" is not counted. Briefs, not titles, decide new starts.
* Pipeline files: the founder's merge.

On the demo: nothing. Cost: US$0. Context share: small.

## Questions
* Question for the tech lead: a cloud Lead has no desk notes folder; should `BUILD_LIVE` point at a copy the desk pushes to the private repository, or do cloud Leads start no build lanes? My recommendation: Mac Lead and desk start lanes (as now); cloud Leads ask the desk.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpd4akZsXngvicGkLY
