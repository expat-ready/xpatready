Item: none (records). Shaping session **S2** of compressed plan v2 (P-991). Scope: Must · Investor demo & team-code comparison (17) + Production deploy & outside accounts (19). Batch 1 merged as #6259.

**Batch 2 of 3**: 8 rows in a new table in BACKLOG.md, "Shaped by S2, batch 2", placed right after batch 1 and before S1's section. Batch 1's IR-13 row is narrowed in place, so `task-spec.py` still reads it first.

| Row | CR | Area | Size | Due | Note |
|---|---|---|---|---|---|
| IR8-PIN-CHECK | CR-833 | tooling | S | after the demo | one records-side tool checks the trust page's pinned statuses against qa's list; IR-8's PINNED stays a pin |
| TRUST-N1 | CR-834 | tooling | 0 | — | the same need as IR8-PIN-CHECK; closes with it |
| DEMO-DATE | CR-836 | Lead | S | Sat 12 Dec 20:30 IST | the plan §5 rule: a demo row still open at 20:00 is either cut or moves the day |
| DEMO-SCRIPT | CR-837 | Lead | S | Fri 11 Dec 20:00 IST | every scene backed by a Works row; the co-pilot appears only as a labelled concept (P-990 D2) |
| DEMO-REHEARSAL | CR-838 | qa | S | Sat 12 Dec 20:00 IST | on staging if L-PIPE11 has merged, else the golden isolated copy; two timed walks |
| A395 | CR-835 | Lead | S | — | the seat split is the founder's choice (lean-team-plan §3): one `grilling` question, then the DECISIONS row |
| CMP-DATA | CR-841 | evidence (Mac) | M | Mon 14 Dec | M1-M7 measured, or marked "not measured: <why>"; teams, never people |
| PROD-0 | CR-721 | Lead (read-only lane) | S | **today, Thu 10 Dec 18:00 IST** | moved up from batch 3 (Lead 96 on #6259); each line priced from AWS's own pages, with page and date |

**Also in this PR**
* The IR-13 row (batch 1) is narrowed to F2, the footer landmark. F3 (`legal-page.tsx:30`, `aria-live`) and F8 (`signup-page.tsx:109`, the footer on the sent state) were already on main. Copilot caught this on #6259; I checked it on main.

**Checks run on this head**
* `tools/check-docs.sh` exit 0.
* `task-spec.py IR-13` exit 0.
* `records-only.sh` says yes.

## Questions for the tech lead
1. **`task-spec.py` cannot read most of this batch's ids.** `trace-requirements.py` `R1_ROW` matches only PF-, FO-, CS-, AUD-, BK-, SEC-, AS-, J-, PL-, IR- and B<n>. So IR8-PIN-CHECK, CMP-DATA, PROD-0, DEMO-*, A395 and (batch 3) DD-3, DD-5 and D6-54 answer "no Release 1 row". The Lead, qa and records rows don't need a task spec. The builder rows do: IR8-PIN-CHECK, CMP-DATA, DD-3, DD-5 and D6-54. Recommendation: a one-line tooling row that widens `R1_ROW` to IR8-, DD-, D6- and CMP- (the way Lead 89 added PL- and IR- on 9 Dec). Until it lands, brief those lanes from the row text. I did not edit the tool in this records PR.
2. **Should IR8-PIN-CHECK fail or warn in check-docs?** A failing check-docs would make a qa records PR that downgrades a pinned row red until a code PR moves the pin. Recommendation: WARN in check-docs, and have the enforcer or lead-watch read the tool's exit code.
3. **CMP-DATA's counter.** cloc would be a new tool (STANDARDS §1 gate). Recommendation: a standard-library line counter, so no gate is needed.

## Founder steps in my scope (not shaped; unchanged from batch 1)
* DEMO-RECORD (CR-839)
* TRK-8D-73 (CR-718)
* PROD-1 to PROD-10 (CR-722 to CR-731)
* A602 (CR-733)
* P-959 (CR-735)

**Next: batch 3** (after this merges): D6-54, DD-3, DD-5 (load test only; the restore drill is PF-8rc's), PF-4pcog, D6-nit (already right in the kept record) and CMP-REPORT.

Not labelled: the current Lead reads and labels each batch.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqinQNRQAFEmbqxySZ
