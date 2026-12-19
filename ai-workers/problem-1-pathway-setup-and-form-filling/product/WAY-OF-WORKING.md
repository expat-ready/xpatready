# How we work (lean model, P-224, from 1 Nov night)

The one page a builder reads; it replaces the swarm (P-220), the team board and the where-checks-run rows (P-181…P-215). Why (1 Nov): 81–85% of PR time was queue wait, 37% of batches failed, 39% of commits were records.

## Roles
| Role | Who | Owns |
|---|---|---|
| **Product owner** | the founder | direction, product decisions, money |
| **Tech lead** (no app code) | one Lead chat on the Mac (`/lead`) | shapes rows ahead, answers questions in batches, reads diffs touching migrations, money or permissions, updates records daily, talks to the founder |
| **Builders** | cloud sessions the tech lead starts, one fresh per row (`/next <area>`); Mac only for standbys he names while the Mac has room (P-344 (3)) | one row each, end to end |
| **Reviewer** (never builds) | fresh agent `screen-reviewer`; plus `screen-breaker` for screens, money, permissions, schema | Approve or Block, once per PR |
| **qa** (never fixes) | one session (`/qa <mode>`) | tests `main` like a person; `qa/BUGS.md`, `qa/CAPABILITIES.md` |
| **Evidence** | Mac session, when needed | official forms, Adobe checks, `sources/`, `code/` |
| **Strategy desk** (never builds, never records) | one Opus 5.5 session at medium effort (P-788; P-511, P-514, P-521); opened and reopened by the Lead with the `strategy-desk` skill | strategy, integration plans, guides, contract drafts, plain-words answers; read-only; files privately in its notes folder; talks to the founder and to the current Lead directly |
| **Integration builder** (P-521) | one cloud session the Lead starts, under the Lead, on the founder's private synced copy only (P-520); a fresh one per row | the hands-on integration work: the nightly sync, their checks green, capability by capability to the desk's contract; never our records; its rules travel in its brief and in a notes file inside the founder's folder of the copy |
| **Outside check** | Devin, weekly | report-only findings into `inbox/` |

The Mac runs the tech lead, the :4400 demo, qa and at most two builders with test copies (standbys the tech lead names, P-344 (3), P-347), plus evidence work on request. No fixed builder count: the tech lead adds builders while batch failures stay under 10% and approved-to-merged under 1 hour, and removes them when either breaks. Areas (screens · forms and AI · runtime · evidence) are file ownership; row owners are at the top of `BACKLOG.md`. Ports: tech lead 4420–4429 · runtime 4430–4439 · screens 4440–4449 · forms 4450–4459 · qa 4470–4479. The demo is :4400 and is never used for tests.

## The loop, one row at a time
1. **Ready.** The row has its acceptance test, its text ("Done when") and every founder decision it needs answered; no build on an open question. **No duplicate (P-526):** the row and the PR carry `Duplicate check: searched <places>; none` or `found <id>` (BACKLOG rows, open PRs including records PRs, `main`'s code, `qa/BUGS.md`, the team's product on the integration track); found → stop and ask the tech lead which copy stays, the other removed first. Each row names what it **touches** and what it **waits on**; lanes whose touch lists overlap never run at once (baton). A new screen part needs a board and the founder's early look, or the tech lead's approval after an independent challenger when there is no board (P-223 (4); skill **screen-concept**). **Outside dependencies listed and started (P-618, B192):** every outside account, sign-up or review the row needs (a domain, a sandbox, a verification, a partner account) is a row in `design/outside-dependencies.md` with its start date, owner, decision date and fallback, and is started by its start date; `tools/outside-deps-watch.py` (in lead-watch) ACTs on one inside its start window, stuck over 48 h, or blocked with no decision date or fallback.
2. **Build.** Own worktree, own branch from `origin/main`, own files. Read → plan in the PR body → implement. Never build on an unmerged PR; split anything bigger than a row (unfinished work merges switched off).
3. **Check.** Locally `bash P/tools/run-suites.sh --changed origin/main..HEAD` exits 0 (judge by the exit code, not the output). The PR is a draft until the reviewer approves: each step is pushed to it (P-344) and a draft push runs only the guard; the PR's own GitHub check runs its affected suites once, when it is marked ready (P-371).
4. **Review.** The reviewer agent once, at the end, on the exact commit; the breaker too for screens, money, permissions, schema. Fix every Blocker and Major with a fail test; fix the Minors or list them in the PR.
5. **Merge.** No label since the switch (#4684, 3 Dec): after a fresh reviewer's `Reviewer: Approve <full sha>` (alone on its line) names the head (a lane rule; see the ready opener below), Mergify queues a non-draft PR from a branch of this repository when `ci`, `pr-rules`, `pr-suites` and `Claude Approvals` are green (`.mergify.yml`), tests it with the latest main and merges it. Gate files (`.github/`, `.mergify.yml`, `.githooks/`, `CLAUDE.md`, `AGENTS.md`, `.claude/`, the guard scripts) never pass Claude Approvals (`.claude/approvals.yml`): the founder merges those by hand. Lanes never open a PR themselves: they push a `claude/**` branch with `qa/reviews/<branch, "/" as "-">.pr-body.md` (a `Title: …` line in its header) and the qa PR opener App opens it (`tools/qa-pr-opener.sh`): as a draft when it holds app code or tools, ready when every file is a record or a qa path (P-915). The ready opener (`tools/ready-opener.sh`, P-917) marks a draft ready on that Approve naming the full head, never for gate files, and for money, migration and permission paths (`tools/lead-read-paths.txt`, read-first lines) only after a "Lead read the diff: <head>" line; Mergify checks no Approve, so on a PR opened ready the Approve is the lane's rule. A draft a person opened by hand (user-authored) needs the founder's Ready click. Merge `origin/main` in only when GitHub shows a conflict (P-270), then re-run the touched suites and push; any later push needs a new Approve on the new head. The label-era step, word for word: `rules/way-of-working-detail.md` › Label era.
6. **Done.** The row's acceptance test is green on `main`, the demo shows it, and qa has passed it: no row counts as Works without qa (quality is never traded for speed).
   **qa per merge batch (P-277, amends P-250):** qa scores `main` after each merge batch, row by row; a Blocker or Major found there becomes a fix row that jumps the queue. qa still scores a PR's own head before merge only when it changes money (paid runs, ledgers), the schema or a migration, permissions, or adds a new screen, and comments its verdict on the PR; a Blocker or Major there is fixed before merge, Minors become follow-up rows. qa's scores go into one qa records PR, merged like any other; qa re-checks on `main` only what the merge could change (the row's acceptance test after merge). The label-era text: `rules/way-of-working-detail.md` › Label era.

**No idle builder (P-259):** a builder holds a queue of at least two ready rows; once its PR has the reviewer's Approve it starts its next row at once, without waiting for the tech lead, and comments "queue empty" on its last PR when it has none. **WIP (P-267):** right after the Approve, a builder builds its next row on its own copy, pushes each step to its branch (P-344; the opener's draft runs only the guard) and asks for its Approve only once its last PR has merged; meanwhile it also fixes its red checks and review findings. Open Majors in an area come before its new rows (P-228). **Finish before starting (P-231):** order by nearness to Works (qa only → one saved AI run → small gaps → new); no new capability while its area has a workable half-done one, unless it is on the strategic path; at most one PR in build and one in review per builder.

## Every PR
* **Title** names the capability IDs it moves (`forms: C11.15 — …`); the first line says "migration" or names a changed shared contract.
* **Body:** what and why, the plan, checks and results, before/after screenshots for anything visible, "On the demo:" (page at :4400 and what to try), the cost (US$0 unless approved), context share, "Questions" with your recommendation, and one `Docs read:` line per library lookup (`/next` §3, LR-126).
* **The item's last PR** has a line `Completes: R1.n` (several: `Completes: R1.77, R1.78`; pr-rules checks it): at its merge `.github/workflows/item-proof.yml` runs the item's pack and `tests/journeys/j_<n>.ts` on GitHub's runners, records the journey's video and comments the verdict (P-728 (3), P-729); qa reads it and walks once (gate A).
* Adds `qa/built/<ID>.md` per capability it finishes (one line: the PR and what a person can now do; P-221).
* **Builders never edit** `STATE.md`, `DECISIONS.md` or `qa/CAPABILITIES.md`; status goes in the PR body; the tech lead updates the records daily.
* **Private split (27 Nov):** the tech lead's records (`STATE.md`, `history/`, `lanes/`, `inbox/`, `reports/`, `ops/`) move to expat-ready/private (`PRIVATE-RECORDS.md`); tools find them with `tools/records-dir.sh`, and lanes find the Lead in `CURRENT-LEAD.md`.
* Every business rule has a passing and a failing test; check labels name the capability IDs they prove (`C1.6: …`); `node P/tools/graph.mjs --check` passes; explicit `any` must not rise (`count-any.mjs`).
* A wait a test relies on fails loudly when it times out (no `.catch(() => undefined)` after a wait).
* Screens use skill **screen-build**. Minor bugs go in one PR per area per day.

## Shared files
Schema: one migration in flight at a time, read by the tech lead; two when both only add new tables or columns to different tables (P-228). One owner per table. `contracts/`: owned by the area that created each (`contracts/workspace.ts`: the forms-in row owner). `api/src/studio.ts`: additive only. Changes to any of them are named in the PR's first line.

## Where checks run
Moved word for word, under the same heading, to `rules/way-of-working-detail.md` (D4, 7 Dec).

## Milestone gate (LR-068)
Moved word for word, under the same heading, to `rules/way-of-working-detail.md` (D4, 7 Dec).

## Questions and stuck
Never wait for a human: put the question in the PR under "Questions" with your recommendation and carry on with what is not blocked; stuck for 10 minutes, ask rather than retry blindly. The tech lead answers in batches, product questions going to the founder one at a time. Disagree with evidence in the PR or in `screens/<item>/challenge.md`; never deviate silently.

## Spend tokens like money (founder, 1 Nov)
Moved word for word, under the same heading, to `rules/way-of-working-detail.md` (D4, 7 Dec).

## How the tech lead handles a founder ask (founder, 31 Oct)
Moved word for word, under the same heading, to `rules/way-of-working-detail.md` (D4, 7 Dec).

## Night playbook and the 3 Nov rules (founder, P-291; evidence: `reports/build-review-2026-11-03.html`)
Moved word for word, under the same heading, to `rules/way-of-working-detail.md` (D4, 7 Dec).

## Product rules (still in force)
* `main` always works: a red check on `main`, a failed demo update or a qa Blocker is fixed before anything else.
* **Reuse, never rebuild:** filling and barcodes (`prototype/p5/fill.py` via `studio/api/src/fill.ts`; `prototype/evidence-lane/E1/tools/`); research on filling, reading or AI drafting starts from `E1/*/STATUS.md`, `prototype/p1`–`p5`, `prototype/expected/source-text/`, `research_notes/`, `reports/`.
* Capability or scaffolding for every element (P-33); the scope test for every finding (P-26); no control cut (P-60). Re-check an agreed but unbuilt screen against `main` before building it (R-109).
* **Demo story** (P-93, `DEMO.md`): a feature is done only when it shows in the story.
* D17 and D20 need an intended user: the scores are never self-awarded.
* **Disk:** below 10 GB free, remove finished copies whose work is pushed (`tools/disk.sh`); never the main copy, the demo copy, `.tools`, `sources/` or `code/`.
* Decisions go in `DECISIONS.md`, one line each, appended, never rewritten. **Process frozen until 10 Nov 22:30 IST** (P-312): a change before then needs measured evidence and the founder's OK; after that, at most one a week. Instruction files stay short (skills and agents under 100 lines, 10 KB).

## Daily measures (tech lead)
Moved word for word, under the same heading, to `rules/way-of-working-detail.md` (D4, 7 Dec).

## Guards (unchanged)
* **Push guard** (`.githooks/pre-push`, CI): never commit `sources/`, `code/`, `archive/`, PDFs, databases, logs or secrets.
* **Merge guard:** no merge without green CI and the reviewer's Approve on the current commit.
* **Live AI is off on every copy.** Never set `*_LIVE=approved` by hand (only through `run-suites.sh` or a test's usage line, which pair it with the fake launcher, P-192); never click a priced button. A paid run needs the founder's Go with the cost stated first; every call goes through the spend ledger.
* **Official sources:** immigration values cite page, quote and date (P-170), or come from the immigration expert; anything else is labelled Sample with a row in `ASSUMPTIONS.md` the same day. Legal points: "Unconfirmed: no counsel".
* **No personal names** in files; roles only.
* `sources/`, `code/` and `archive/` are read-only references.
* **Never force-push** or rewrite history; commit and push only on your own branch.
* **SB-1 (founder order 7 Dec, P-214):** no git merge, merge --abort, reset --hard or checkout that touches `.claude/skills` from a sandboxed Bash in the main copy; lead-sync.sh does merges there (the sandbox cannot write `.claude/skills`, so these stop half-way and freeze the copy). Enforced by `tools/lead-sync-gate.sh` (PreToolUse); test `tools/check-lead-sync.sh`.
* **New technology** only through `STANDARDS.md` §1 with the founder's OK, recorded in `ENVIRONMENT.md`.

## Tech lead housekeeping (moved from the lead skill word for word, 6 Nov, to keep the skill under 10 KB, P-203)
Moved word for word, under the same heading, to `rules/way-of-working-detail.md` (D4, 7 Dec).

## Enforcer stamp and cap (moved from the enforcer skill word for word, 18 Dec, to keep the skill under 10 KB, P-203)
Report (the script prints it): 🟢 automatic (PASS), 🟡 still manual (FAIL the Lead does by hand), 🔴 needs action (who and the founder's exact step). The founder's push: a red finding at once, the same finding again only after 60 min or when it changes (the stamp carries `red <Cnn>:<sig> at <epoch>`); otherwise once, on the scheduled :14 run (minute 05-25) of 09, 13, 17 and 21 IST. The same red finding in two runs in a row, unchanged, adds `🔴 red twice, no action: <finding>` to the `DESK:` line, once per streak (stamp `red2 <Cnn>:<sig>`).
Each run pushes an empty-tree commit to `refs/heads/enforcer/stamp` (message: IST time, FAIL count), so the GitHub alarm `lead-gap.yml` (every 10 min, no Mac; `lead-gap.py`, PIPE-247e) pages the founder (an issue mentioning the repository variable LEAD_GAP_PAGE) when no report came in 45 min.
Not checks, because something else enforces them already: the Lead's check stamp alarm (`lead-gap.yml` on GitHub, restored by PIPE-247e after the 3 Dec switch deleted it) and the Lead copy's age (`lead-age.sh recut` in the session-start hook). A529: remove a check when GitHub or a hook enforces it; never more than 21 (A553 raised A529's 15 by its five; C21 added by the founder 6 Dec night). Test: `bash enforcer.sh --self-test` covers C02, C07, C08 (with a replay of the 18 Dec 12:19-14:44 IST stall), C09's queued-without-batch part, C14, C16-C21, red twice, the ids, the own folder and the GitHub hosts.

## Where things live
The file map is in `PRODUCT.md`; the bar is `STANDARDS.md`, `EXPERIENCE.md`, `QUALITY.md`. `lanes/` and `history/` are history.

**Library masters (founder, 15 Nov):** Moved word for word to `rules/way-of-working-detail.md` › Library masters (D4, 7 Dec).
