Title: pipeline: ENFORCE-FINISH-FIRST 3/5 — a 6th build-lane start is refused (lane-preflight hook and the desk's night plan; P-1093, P-1090)

## What and why
Founder P-1093 ("Yes, finish-first"): **at most 5 build lanes**; reviews, qa and fixes to a red main (P-214) stay outside the cap. P-1090: by tool, not text. Lanes start in two places, and both now refuse a 6th build start:

* `product/tools/build-lane-cap.py` (new): a **build brief** names `/next screens|forms|runtime` or has `Kind: build`; **exempt**: a brief naming P-214, or of kind review/qa/evidence (`Kind: review|qa|evidence`, `/qa`, `/next evidence`, the reviewer). Running build lanes are counted from the Founder desk's `sessions-live.json` (the file enforcer.sh C16 reads; same reader, same 20-minute activity window and title rules, minus review/evidence/P-214 titles). The file must be **fresh (≤20 min)**: missing, unreadable or older → the build start is refused with **"refresh first"**, never counted as 0. `BUILD_LIVE` names another file (a cloud Lead).
* `lane-preflight.sh --hook` (the start_session/create_session hook the Lead and the desk go through): the cap runs first, fails closed (a crash refuses).
* `night-list.py plan` (the desk's night go): a build row takes a free slot in row order; a build row past the free slots, or every build row on a stale file, prints `REFUSED: row <#> (...): <reason>` instead of its plan line, and plan exits 1. The desk quotes it to the Lead (its rule 3: never routed around).
* `ci.yml`: `check-build-lane-cap.sh` joins the tools' list (`check-night-list.sh` is already there).

## Done when, with evidence
Run in this lane's cloud copy, branch from origin/main `627327e553`:
* `bash product/tools/check-build-lane-cap.sh` → **exit 0**, 8 passed, 0 failed, through the real hook: 5 build lanes → a 6th build start **denied** ("5 build lanes are running (cap 5"); 4 → the 5th passes this rule; 25-min-old file and no file → denied "refresh first"; with 5 running a P-214 fix, a `/qa` start, and (stale file) a review start pass this rule; `build-lane-cap.py --self-test` 15 PASS.
* Mutation: the same test against main's `lane-preflight.sh` → **3 failed** (exit 1).
* `bash product/tools/check-night-list.sh` → **exit 0**, 52 passed: new cases "plan refuses a build row while 5 build lanes run, exit 1", "plan lists the build row while 4 run", "refuses on a 25-minute-old file: refresh first", "lists a P-214 build row while 5 run".
* `ci-and-lists.mjs` exit 0, `check-docs.sh` exit 0, `check-write-token.sh` exit 0.

Mutation: see above.
Duplicate check: searched BACKLOG*.md, open PRs (gh), main's tools: lab-cap.py's start refusals were removed on 16 Dec (report lines only), start-cap-guard.py caps starts per typed turn (10), not lanes; enforcer.sh C16 counts ≥5 building lanes as a floor, not a cap; none.
Docs read: none (no new library API).
Explainer: when 5 build lanes are running, starting another `/next screens|forms|runtime` lane is refused with the count; finish or end one first. A main-red fix (brief names P-214), a review, qa or evidence lane still starts.

## Risk
* Medium: a start from a copy with no fresh `sessions-live.json` (a cloud Lead, or the desk late on its refresh) refuses every build start until the file is refreshed, as the brief asks ("else refuse with refresh first"). A non-build start is never affected.
* Titles decide which running sessions are build lanes: a build lane titled "review …" is not counted. Briefs, not titles, decide new starts.
* Pipeline files: the founder's merge.

On the demo: nothing. Cost: US$0. Context share: small.

## Questions
* Question for the tech lead: a cloud Lead has no desk notes folder; should `BUILD_LIVE` point at a copy the desk pushes to the private repository, or do cloud Leads start no build lanes? My recommendation: Mac Lead and desk start lanes (as now); cloud Leads ask the desk.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpd4akZsXngvicGkLY
