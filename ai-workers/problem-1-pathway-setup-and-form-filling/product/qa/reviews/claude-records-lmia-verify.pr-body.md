Title: records: LMIA-VERIFY — the P-992 Must employer rows checked against main, one table

**LMIA-VERIFY (R1.80; P-992, the desk's scope scan of 16 Dec).** Read-only records PR: one new table file, `product/qa/lmia-verify-2026-12-16.md`, and this body file. No code, no migration, no backlog edit (the tech lead updates the rows' status from the table). Live AI off, US$0.

## What and why
The Founder desk's scope scan found many employer (LMIA) Must rows whose built state was unknown. The table checks each one against main `beb6ba6537`: the row's own touch files and test, a search for its code names, and whether its test runs in CI.

Result, 23 lines (AG17-2 is split into AG17-2a and AG17-2b in the backlog): **Built 0 · Partly built 2 (CP9-6, AG17-PLAN) · Missing 21 · Unverified 0.** What is on main is the base only: schema (CS-98a), rule pack (CS-98r), file set-up (CS-98b), recruitment (CS-98c), job offer (AG17-OFFER) and the portal seats and roster API (CP9-1, -2, -2b, -3). Nothing after recruitment (submission, decision, workers, after approval, the file's actions) and no corporate screen is on main. The table ends with each missing row as a one-line candidate lane (size, touch list, what it waits on); six can start now.

Item: R1.80

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` for LMIA-VERIFY (one row, BACKLOG.md 2143), the 52 open PRs and `git ls-remote --heads origin` for "lmia-verify" (none), `product/qa/` for an earlier table (none); none.

Docs read: none (no new library API)

## Done when
Done when: the table covers every row named in the brief with evidence or "Unverified" and a reason, `check-docs.sh` exits 0, and the branch is pushed. Stop after 3 tries at any check that will not run, recorded as Unverified instead of a 4th try.

* Coverage: CS-98d, CS-98e, AG17-1, AG17-2a, AG17-2b, AG17-3 to AG17-12, CP9-4, CP9-5, CP9-6, AG17-PLAN, AG17-LINK, AG17-QNR, AG17-PACK, AG17-RETAINER: 23 table lines, each with a file path or a search and its result.
* `bash product/tools/check-docs.sh`: exit 0 ("docs OK").
* No check failed to run; nothing is Unverified.

Mutation: none (records only: no code and no test changed).

Explainer: none (records only; the table file is the explanation).

Size: 2 files, records only.
