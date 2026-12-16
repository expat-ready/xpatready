qa: R1.REQ-REG — outcome-based requirements register for SA-1B, AG-7, AG-9, CP-1 (550 lines, one verdict each)

**R1.REQ-REG (Founder desk 22; P-998), qa lane, records only.** Every team requirement line of SA-1B, AG-7, AG-9 and CP-1 has one verdict on main `bdeedb446c`. Each verdict is judged on the outcome a Canadian firm needs, not on whether our code cites the line. This change touches no app code and does not edit triage.csv.

## Explainer
What changed: a new folder `product/design/requirements-register/`:
* `register.csv`, with the columns the brief names;
* the four module pages;
* the README: method, counts, gap rows for the Lead, and a one-page summary for the founder and an investor;
* `verdicts.py`, the judgements;
* `evidence.py`;
* `build.py`. It writes the CSV, the pages and the two README tables, and it refuses a line with no verdict or with two.

Why: the founder must show the co-founder how the partner team's ~2,560 lines map to what we built. The 8 Dec triage only counted citations. P-998 makes this register the single source of truth once it lands.

What could break: nothing that runs. These are records. `check-docs.sh` exits 0.

## Result

| Module | Lines | Delivered | by AI | by design | Held (qa re-score) | Gap | Cut | Cut proposed (founder decides) |
|---|---|---|---|---|---|---|---|---|
| SA-1B | 224 | 85 | 8 | 15 | 2 | 36 | 57 | 21 |
| AG-7 | 127 | 66 | 0 | 7 | 4 | 28 | 8 | 14 |
| AG-9 | 77 | 31 | 5 | 4 | 0 | 8 | 14 | 15 |
| CP-1 | 122 | 31 | 1 | 23 | 0 | 43 | 4 | 20 |
| **All** | **550** | **213** | **14** | **49** | **6** | **115** | **83** | **70** |

* **282 of 550 lines are delivered**, 6 of them held until qa re-scores C6.6 and R1.5 (tech lead, 11 Dec).
* **No team wording** (founder, 11 Dec: the repository is public): the register holds ids, the team document's name, our own outcome words, verdicts and evidence; `build.py` refuses a reason or gap title that shares 30% of its word triplets, 35% of its content-word pairs (paraphrase), or any 5-word run, with the team's text.
* **The 115 gap lines group into 35 proposed rows.** 6 are L:
  * several applications per case (RQ-01);
  * the IRCC form in the browser (AG-7-109);
  * LMIA;
  * the employer portal;
  * client messages;
  * Review & sign.

  The other 29 rows are 14 M and 15 S.
* **70 proposed cuts against the P-967 re-sort** are flagged for the founder. Each has a one-line reason.

## Done when
* [x] Every line of the four modules has one verdict on a named main sha (`build.py` refuses gaps or doubles; 550 of 550).
* [x] The README totals add up (`build.py` asserts it per module).
* [x] `bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/check-docs.sh` exits 0.
* [ ] PR open with the reviewer's Approve.

## Checks
* 75 checks (the 72 the register names and 3 related) were run with `run-suites.sh --only` on main's code `bdeedb446c`, live AI off, in four batches (a container restart cut one): 74 pass, results in `runs.tsv`. `check_pf4_identity` could not start in this cloud copy after two tries (it needs the database `xr_studio_pf4`, which the Mac set-up makes); it backs only AG-7-42, already held on R1.5. The runner stamps the PR head, whose commits add records only.
* Walk j_62 (client portal: sign-in, own case only, another client's case refused, pause and restore, staff and client planes apart) on isolated copy qa_j62 (:4470), live AI off: 21/21, exit 0. Walk j_64 (upload through a checklist line and the link, paused offline and resumed to "Uploaded", another firm refused) on isolated copy qa_j64 (:4471): 27/27, exit 0.

## Review
Round 3 (the last the stop rule allows) asked for changes once more: I-9, ten reasons still restating their line clause by clause, and Nits 9-10. All fixed in the following commit without a fourth review: the approval is the tech lead's call. `wording-watch.tsv` lists 47 reasons for a person to review. Round 2 asked for changes again (I-7 paraphrase, I-8 two partial lines, Nits 5-8); all fixed in round 3's commit. Round 1 (independent reviewer, `qa/reviews/claude-optimistic-meitner-28721x.review.md`, team quotes removed from it): Request changes, 6 Important, 4 Nits; all fixed in the next commit (see the PR comment).

## Questions for the tech lead (answered by Lead 98 on the PR)
1. **P-998 enforcement.** P-998 says three changes land "in the same records PR":
   * the register named in the Start read and in STATE "Start here";
   * the lane-brief gate requiring a register id;
   * check-docs failing a backlog row whose requirement the register does not list.

   These touch the Lead's start files and the pipeline (a founder merge). This PR does not make them. Should they go in a Lead PR that follows this one?
2. **70 proposed cuts.** They are listed per module under "Cut (proposed, founder decides)". Do they go to the founder as one grilling round, or per module?
3. **Two Delivered lines lean on Partial capabilities:** C6.6 for SA-1B-261 and 264 and AG-7-60, 61 and 117, and R1.5 for AG-7-42. Keep them as Delivered, or hold them as Partial until qa re-scores?

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrioBQYC2VfG1peGHK
