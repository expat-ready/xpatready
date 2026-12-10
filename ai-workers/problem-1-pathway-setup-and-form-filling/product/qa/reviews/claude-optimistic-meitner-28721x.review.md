Verdict: Request changes
Reviewed commit: c89378fd2f7a74f78cacc244a0faa123c6cabeb6 (branch claude/optimistic-meitner-28721x)

Independent review of the requirements register (R1.REQ-REG, P-998) in `product/design/requirements-register/`. Paths below are relative to `ai-workers/problem-1-pathway-setup-and-form-filling/`.

## What passed

* `python3 build.py` exits 0, and `git status` stays clean afterwards. The committed `register.csv` and module pages match `verdicts.py`. I deleted `__pycache__`.
* The totals add up: 216 + 15 + 47 + 6 = 284 delivered (51.6%, shown as 52%); 83 + 70 = 153 cut (28%); 113 gap lines (21%); 284 + 113 + 153 = 550. The gap table has 35 rows: 6 L, 14 M and 15 S. The README summary matches the generated counts table.
* Every check file named in `evidence.py` exists in `prototype/studio/tests/`. Every code path resolves, apart from N-1.
* No personal names are in the files. They use roles only.
* Sample: 30 verdicts were read against the code or the team text:
  * Delivered: SA-1B-15, 38, 47, 52, 214, 250, 296; AG-7-13, 28, 34, 49, 104, 115; AG-9-15, 29, 35; CP-1-60, 82, 94, 97, 98, 109.
  * Delivered by AI / by design: AG-9-43, AG-7-5, CP-1-6.
  * Gaps: SA-1B-194, AG-7-78, AG-7-105, CP-1-9, CP-1-91, SA-1B-235.
  * Cuts: SA-1B-150, AG-7-76, AG-7-111, AG-9-69, AG-9-73, CP-1-87. A reviewer would accept the cut reasons, and the re-sort tags match `r1-resort-2026-12-09/resort.csv`.
  * Most Delivered lines hold up. For example:
    * reopen (`api/src/case-close.ts`);
    * the pass with a reason (`api/src/readiness.ts:3-7`);
    * a different person releases (`api/src/programs.ts:464-466`);
    * the lead representative at opening (`api/src/runtime.ts:404`);
    * a new upload on an approved line goes back to received (`contracts/documents.ts:14`, `api/src/case-checklist.ts:416-444`);
    * the deposit request (`api/src/client-money/trust/`).

## Important

**I-1: Team wording is copied or closely paraphrased, which breaks the founder's 11 Dec hard rule.** README.md:64 says "[quote removed: team wording, public repository]". Many reasons are the team's card title or "1. Outcome" sentence with a few words dropped.

I compared each reason with the matching team card (SA-01B v2.8, AG-07 v3.16, AG-09 v2.1, CP-01 v0.16). 41 reasons share 50% or more of their word trigrams with the card, and 62 share a run of 6 or more words. Near-verbatim examples:
* AG-9-35 (verdicts.py:332): "[quote removed: team wording, public repository]" The team's outcome reads "[quote removed: team wording, public repository]".
* CP-1-109 (verdicts.py:391): "[quote removed: team wording, public repository]" The team text is "[quote removed: team wording, public repository]".
* AG-7-49 (verdicts.py:232): the team outcome sentence, nearly word for word.
* SA-1B-214 (verdicts.py:119): "[quote removed: team wording, public repository]".
* CP-1-82 (verdicts.py:380): "[quote removed: team wording, public repository]".
* More reasons: AG-7-104 (:254), AG-7-13 (:204), AG-7-28 (:216), AG-9-15 (:316), CP-1-98 (:386), CP-1-60 (:375). Card titles reused as reasons: SA-1B-296 (:140), AG-7-115 (:260), AG-9-29 (:328).
* Gap row titles in `GAPS`, which also appear in README.md and register.csv:
  * MESSAGES (verdicts.py:43) repeats CP-1-67's "[quote removed: team wording, public repository]".
  * RETAINER (:30) repeats AG-7-105's "[quote removed: team wording, public repository]".
  * OFFER (:17) repeats SA-1B-235's title.
  * UPLOADSTATE (:42) paraphrases CP-1-39 clause by clause.

Fix: rewrite every reason and gap title whose trigram overlap with its card is 30% or more (about 90 entries) in our own outcome words. Say what works on main and where, not what the card says. Then add an overlap check to `build.py` that fails above a threshold, so the rule stays enforced.

**I-2: AG-7-49 is Delivered, but the feature is not built. AG-7-34 overclaims.**
* AG-7-49 (verdicts.py:232) says the case stays open "until the after-decision items are done". `prototype/studio/api/src/case-close.ts:7` says: "Not built here: the case closing itself (AG-7-34 rule 1 waits on after-decision items, AG-7-49; staff close only, Lead ruling)". Nothing in `api/src`, `engine` or `web/src` names after-decision items.
* AG-7-34 (verdicts.py:221) says "A case closes when its after-decision items are done or by staff with a reason". Only the staff close is built.

Fix:
* AG-7-49: make it a Gap (a new S/M row) or a Cut with a reason.
* AG-7-34: make it Delivered by design: staff close with a reason, Lead ruling. Drop the after-decision clause.

**I-3: AG-7-115 is Delivered, but the status words it names do not exist.**
* The reason (verdicts.py:260) gives "not sent, sent, in progress, submitted" per person per filing. Main has part progress ("n to answer" / "Not started" in `web/src/runtime/questionnaire.tsx:467`, a parts bar at :522) and link sent times (`api/src/person-link.ts`).
* There is no client submit of a questionnaire, so there is no "submitted" state. The register itself says client submit is missing (QUESTBACK gap, CP-1-47 and 48).
* The same problem affects CP-1-109's "at ... submit" (verdicts.py:391).

Fix: make AG-7-115 Delivered by design, giving progress per part as the reason. Or make it a Gap under QUESTBACK or STILLNEEDED. Remove "submit" from the CP-1-109 reason.

**I-4: CP-1-97 is Delivered, but its core rule is a proposed cut elsewhere in the register.**
* The team line is the shared upload component plus the password-protected-PDF prompt. The register marks it Delivered as "one shared resumable upload" (verdicts.py:385).
* AG-9-69, the password prompt, is a proposed cut, and so is the "password PDFs" item in the AG-9 conveniences group.
* One outcome gets two opposite verdicts.

Fix: give CP-1-97 the same proposed cut as AG-9-69, or make it Delivered by design with a reason that names the prompt as cut. Re-check one consequence: AG-9-69's card says the scanner treats a locked file as infected today (GuardDuty UNSUPPORTED, `api/src/platform/files/scan/guardduty-scan.ts:9`). Calling the prompt a "convenience" should be checked against that before it goes to the founder.

**I-5: The SA-1B-194 gap (AGEDATE) states the code wrongly.** The reason (verdicts.py:106) says "age is read on today's date, not the filing (lock-in) date". In `prototype/studio/engine/runtime/case-checklist.ts`:
* lines 148-151 work ages out on the application date once it is answered;
* lines 175-185 use the release's own reference date for an age field when there is one;
* the screen says so ("Ages are worked out on the application date").

Only questionnaire and eligibility conditions might still read today's date, and the register gives no evidence for that.

Fix: re-judge it. Delivered (or held) for checklist age conditions, and a narrower gap with a cited code path for whatever really reads today's date. Correct the AGEDATE row title to match.

**I-6: The evidence claim "re-ran 60 checks" is false.**
* README.md:90 and the PR body (`product/qa/reviews/claude-optimistic-meitner-28721x.pr-body.md:48`) say 60 checks were re-run.
* `runs.tsv` has 34 rows.
* Delivered rows name 72 distinct checks, and 32 of them have a run result. 105 of the 284 delivered or held rows show no run result.

Fix: state the true number (34 run; 72 named, 32 of them run). Or run the other 40 and add them to `runs.tsv`.

## Nit

* **N-1:** `evidence.py:33` (C4.4) gives `contracts/history.ts`, but `evidence.py:5` says paths are under `prototype/studio/`. The file is `prototype/contracts/history.ts` (imported as `../../../../contracts/history` from `web/src/runtime/questionnaire.tsx:17`). Fix the path.
* **N-2:** Two line references are stale.
  * `evidence.py:38` points at `programs.ts:443-445`. The different-person release check is at `api/src/programs.ts:464-466` and `:518`.
  * `evidence.py:43` points at `runtime.ts:329`. The release-pin check is at `api/src/runtime.ts:108-112`.
  * Fix: drop the line numbers or correct them.
* **N-3:** The module-page tables have more separator cells than header cells. `build.py:184` has 4 headers and 5 separators; `build.py:175` has 5 and 6 (see AG-7.md:12). GitHub does not render a table whose delimiter row does not match its header, so the Delivered and Gap tables on every module page show as plain text. Make the counts equal.
* **N-4:** The SA-1B-52 reason (verdicts.py:79) lists "family maximum" as a fee basis. Check that this is what `engine/runtime/filings.ts` does. If it is, keep it in our words (see I-1).
