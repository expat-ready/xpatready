Title: records: shape S4 batch 1

**Records only (BACKLOG.md and this body).** Shaping session S4 of the compressed plan v2 (P-991, P-992, #6238): Should · Additional requirements, the second 40 of the 80 Not-shaped rows in `design/compressed-plan-2026-12-10/moscow.csv` order (CR-560 … CR-680, then CR-844). Batch 1 of 5: the eight AG-18 import rows, CR-560 to CR-570. Read on origin/main c9d33d85.

**Rows made Ready** (new section "S4 shaping, batch 1: data import (AG-18) rows", just above "Fourth track"):

| Row | CR | Area | Size | Sits under (focus) | Waits on |
|---|---|---|---|---|---|
| AG18-CLOSEDa program mapping | CR-560 (a) | runtime + screens | M (re-sized from S) | R1.35 (not listed) | — |
| AG18-CLOSEDb closed summary | CR-560 (b) | runtime | S | R1.35 (not listed) | AG18-CASE (CR-559), AG18-CLOSEDa |
| AG18-DATES key dates | CR-561 | runtime | M | R1.74 ✓ | AG18-CASE |
| AG18-FILES retention | CR-565 | runtime | S | R1.105 ✓ | — |
| AG18-QUIET Not started | CR-566 | runtime (migration) | M | R1.36 ✓ | AG18-CASE (case part only) |
| AG18-START start automations | CR-567 | runtime + screens | M | R1.36 ✓ | AG18-QUIET |
| AG18-PEOPLE people and clients | CR-568 | runtime + screens | S | R1.29 ✓ | AG18-CASE (family-on-filing part) |
| AG18-DUP duplicates | CR-569 | runtime | S | R1.35 (not listed), R1.98 ✓ | AG18-CASE, CS-98a |
| AG18-MONEY opening balances | CR-570 | runtime (money) | M | R1.58 ✓ | AG18-PEOPLE |

Each row has: a duplicate check (section line + per row, P-526), a touch list, the R1 item it sits under, a size, a testable Done when ending "stop after 3 tries" (LR-121), the area, its decisions quoted, and a `Source:` with hashed requirement ids (`trace-requirements.py --cite`).

**Founder-step rows in this batch:** none.

**Proposed focus line for the Lead** (P-991: "a row goes on it under its R1 item ... with no force-fit"): `| R1.35 | AG18-CLOSEDa, AG18-CLOSEDb, AG18-DUP (and AG18-CASE, AG18-PEOPLE, AG18-FILES) | <Lead> | the AG-18 import targets (S4 batch 1; CR-559..CR-570) |`.

**Questions for the tech lead** (each with my recommendation; the rest is shaped):
1. **`task-spec.py` cannot read these row ids.** `trace-requirements.py` `R1_ROW` accepts only PF-, FO-, CS-, AUD-, BK-, SEC-, AS-, J-, PL-, IR- and B<n> ids, so `/next <area> AG18-DATES` gets "no Release 1 row" (checked: `task-spec.py AG17-1` fails the same way today). **Recommendation:** a one-line tooling row widening `R1_ROW` to the completion register's row ids (e.g. `AG17-`, `AG18-`, `CP1-`, `SA1-` … families); until then a brief names the row and its R1 item and the builder reads the row directly. I kept the register's ids (AG18-…, as the AG17 rows do) so the completion register, moscow.csv and BACKLOG agree.
2. **AG18-CLOSEDa before AG18-CASE.** AG18-D45: "AG-18-10 and AG-18-85 are built with the case target". AG-18-10 (program mapping) is in my CR-560; the case target is CR-559 (first half, another shaper). **Recommendation:** AG18-CASE waits on AG18-CLOSEDa (the program part of the mapping), named in AG18-CLOSEDa's "waits on"; please carry that into CR-559's row when it is shaped.
3. **AG18-FILES (CR-565) and SA11-IMPORT-PURGE (CR-680) are the same job.** **Recommendation:** AG18-FILES builds it; SA11-IMPORT-PURGE (my batch 5) is shaped as the proof of SA-11-41's audit and 7-year parts on that job, not a second job.
4. **Key dates.** No status-expiry key-date type is declared anywhere on main (X-3 is "a placeholder only"); AG18-DATES therefore imports only the declared government-step types and refuses others with a stated reason (AG-18-81). **Recommendation:** keep it so; a status-expiry type comes with its own row when the configurator declares it.

**Duplicate check:** searched BACKLOG.md, `qa/BUGS.md`, open PRs (GitHub search "AG18" and "records: shape": only #6258, #6259, #6260, none holding these rows) and main's code (named in the section line and per row). Partial overlaps named per row: `quiet.ts` (AG18-QUIET reuses it), PF-10t's person target (AG18-PEOPLE extends it), the name-only company match (AG18-DUP adds keys to the one matcher).

**Checks:** `bash product/tools/check-docs.sh` exits 0 ("docs OK"). No gate file, app code, RULES.md or DECISIONS.md touched. Cost US$0.

**Not labelled:** the current Lead labels it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqG3pisqBAmSy8aFr9
