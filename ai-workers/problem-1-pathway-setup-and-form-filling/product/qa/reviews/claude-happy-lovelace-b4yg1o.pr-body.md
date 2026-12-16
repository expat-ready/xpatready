Title: records: shape S6 batch 1 — Lab clean-up B165, PORT-CHECK, DD-1a/1b, DD-2a/2b, DD-6, L-PIPE11

This PR is records only:
* `product/BACKLOG.md`: one new section, "Ready rows, shaped S6", placed above "Next" so `task-spec.py` and `/next` find these rows first (it reads the first row with the id);
* this body.

It has no app code and no pipeline or gate file. It costs US$0. The current Lead reads and labels it (P-385); no label from this session.

## What
Shaping session S6 of the compressed plan v2 (P-991, P-992; C6 "six parallel shaping sessions"). Scope S6: Should · Lab clean-up (28 rows) and the AI rows for the built assists (9 rows; nothing tagged "AI worker", P-989). This is batch 1: the first 6 "Not shaped" Lab clean-up rows in `moscow.csv` wave order (W2 production-ready and clean-up), as 8 Ready rows, because DD-1 and DD-2 are split at the gate-file line (C8).

| Row | CR | Area | Size | Starts |
|---|---|---|---|---|
| B165 (4 parts) | CR-738 | runtime | L | after a focus line; recommended after stage B (Sat 19) |
| PORT-CHECK | CR-740 | tooling | S | now |
| DD-1a headers + unsafe-SQL read | CR-741 | runtime | M | after a focus line |
| DD-1b gitleaks, ZAP, Scorecard | CR-741 | tooling (gate) | M | Sat 19 Dec, founder merges (C8) |
| DD-2a npm scripts + OpenAPI | CR-742 | tooling | M | now |
| DD-2b CI coverage + OpenAPI step | CR-742 | tooling (gate) | S | Sat 19 Dec, founder merges (C8) |
| DD-6 pipeline trims | CR-743 | tooling (gate) | M | Sat 19 Dec, founder merges (C8) |
| L-PIPE11 staging reset | CR-745 | tooling | M | now |

What each row carries: duplicate check, touch list, waits on, the item it sits under, size, what it deletes (P-981 (1)), a testable Done when with "stop after 3 tries" (LR-121), and its decisions quoted.

Facts measured on origin/main c9d33d85cf for these rows (each is in the row):
* B165: the Prisma schema is already multi-file (prisma/schema/), so four files are left, not five.
* DD-1: the "84 raw SQL calls" are now 949 calls in 269 files. The read is scoped to the 102 `…RawUnsafe` calls in 39 files, because tagged-template calls are parameterised by Prisma's design.
* DD-2: the studio's package.json has no scripts. c8 is already a dependency and zod is 4.6.7, so OpenAPI uses zod's own `z.toJSONSchema`, with no new dependency.
* PORT-CHECK: the scope comes word for word from #5587's PR body (the "Widen the check in its own row?" question) and Lead 44's comment ("Q7: yes. A separate tooling row after the 13").

Duplicate check: searched BACKLOG.md, the completion register (design/completion-register.csv), `git log origin/main --grep` for each id, the 18 open PRs (10 Dec 07:xx IST, one listing) and the code on c9d33d85cf; none, except PIPE-FLAKE-FO3ST3, found done (question 2).

Checks: `bash product/tools/check-docs.sh` exits 0 ("docs OK").

## Questions for the tech lead
1. **Focus-list lines for B165 and DD-1a.** Both are runtime app code, so `focus-check.py` refuses a brief for them until `focus-list.md` names them; I do not edit that file. The rest of this batch is tooling and passes. **Recommendation:** add DD-1a under the "Compressed plan wave 1" R1.80 anchor now. For B165, add it there for Sat 19 Dec, after stage B's folder move (P-990 D3), or drop it at the 14 Dec re-forecast (the register marks it stale): splitting four files the day before they move risks conflicts on both PRs.
2. **PIPE-FLAKE-FO3ST3 (CR-746) is done on main.** 164fec08 (8 Dec, "carry #5989 FO-3st3 Dubai fix into the revert") is on main. check_fo3st3_types_browser.ts lines 206-209 wait for the Dubai reload and compute the hour. **Recommendation:** tick CR-746 Done on that commit; no row shaped.
3. **Gate-file rows cannot be proven by Fri 18 under C8.** DD-1b, DD-2b and DD-6 touch only gate files. The plan puts them in Should, "proven on staging Fri 18 Dec", but C8 holds gate files until after Fri 18. **Recommendation:** run them in clean-up stage B, Sat 19 Dec (P-990 D3), as founder-merged pipeline PRs, and read them as outside the Fri 18 Should count.
4. **`task-spec.py` refuses tooling rows.** It exits 1 ("no Release 1 row …") because it traces Release 1 requirement rows only, the same as the existing Ready rows PF-8pu, OPS-OUTBOX and AI-STRATEGY. The Done when is in place. **Recommendation:** dispatch these rows by name (`/next <area> <row>`), as for those; no tool change asked.

## Founder-step rows in scope S6 (not shaped, for the Lead)
Lab clean-up:
* CR-767 LAB-AUT-6 (setup-token for the claude-code-action pilot);
* CR-778 A571 (cloud lanes: draft PRs and fast-forward of taken-over branches);
* CR-779 A572 (stop-hook option);
* CR-782 A575 (desk skill and settings change on protected paths);
* CR-786 A601 (confirm the R1.107/R1.22 narrowing);
* CR-788 A605 (turn off CodeQL default setup);
* CR-804 P-962 (create the reader GitHub App).

AI:
* CR-846 AI-Q2 (where client data may go to a model);
* CR-847 AI-Q3 (launch model for C6.5 and C7.5; AI-EVAL waits on it);
* CR-848 AI-Q4 (who turns live AI on, and the per-firm cost cap).

## Next batches (same scope, wave order)
* Batch 2: RUNS-WAITING-QUEUED, QA-J2, QA-J3, ENF-OPENER, ENF-943, ENF-COV, A574, P-901.
* Batch 3: P-902, P-909, P-953, P-961, P-965, A164, then the AI rows AI-POSITION, AI-REG.
* Batch 4: AI-DEMO, AI-EVAL, AI-CAP-DOCS, AI-ENGINE-CORE.
