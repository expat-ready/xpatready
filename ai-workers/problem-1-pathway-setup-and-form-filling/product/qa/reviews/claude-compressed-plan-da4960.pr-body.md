Title: records: compressed plan v2 — MoSCoW for all 554 open rows, fixed shape→build→prove→record pipeline; Must Mon 14 Dec (LMIA chain Wed 16), Must+Should proven Fri 18 Dec

This PR is records only:
* `product/design/compressed-plan.md`;
* `product/design/compressed-plan-2026-12-10/`: two read-only scripts (`measure-flow.py`, `moscow.py`) and the side CSV `moscow.csv`, which holds the MoSCoW class, size, stage and wave for every open row;
* this body.

It has no app code and no pipeline or gate file. The register itself is not edited. It costs US$0. The current Lead labels it after reading the diff (P-385).

## What and why
This answers the founder's asks of 10 Dec, typed ~05:5x, ~06:0x and ~06:1x IST via Founder desk 22: everything in 3–4 days, all of it in parallel, one fixed plan, and Must / Should / Could for all 554 open rows.

**MoSCoW, by stated rules, on register 64fe77c214 (#6236):**
* **Must:** 119 rows, 117.4 lane-days.
* **Should:** 174 rows, 148.5 lane-days.
* **Could:** 241 rows, 230.0 lane-days.
* **Won't now:** 20 rows (AI workers, P-989).

**Timeline:**
* **Demo video Sun 13 Dec:** 18 named rows, 14 lane-days.
* **Must Works Mon 14 Dec 18:00, except the LMIA chain.** That chain is 22 rows. Charter V2 and P-954 name them, and they are serial: 2.8–5.6 days, so Wed 16 Dec.
* **Must + Should built Thu 17 Dec, proven on staging Fri 18 Dec 18:00.**
* **Must + Should by Mon 14 Dec is not supported:** it needs about 76 branches in flight; the measured average is 14.7.

**The plan:**
* A fixed pipeline: shape → build → prove → record.
* WIP limits per stage: Ready stock ≥ 2 rows per builder; ≤ 2 rows waiting per qa session.
* Waves started one typed turn at a time: 6 turns, about 6 h of the founder's time.
* Resources and the limits that bind, including the GitHub API budget (Lead 93's figures).
* Outside clocks on dated tracks.
* A staging-proof rule, with the evidence for it (the PF-4bs3b screen was missing on staging).
* Eight changes, each with its risk.
* Slip rules written in advance, so the plan itself does not change.

**Flagged to the founder:**
* P-960 put WhatsApp Later, but the register marks it essential.
* The LMIA chain can stay Must (recommended, with Wed 16 Dec) or move to Should (all Must on Mon 14 Dec).

## Checks
Every command in §10 re-runs with exit 0 on origin/main 61c19eec52 and register 64fe77c214:
* M1 (`measure-throughput.py`, three windows);
* M2 (`measure-flow.py`);
* S1 (`moscow.py`, which writes `moscow.csv`: 554 rows).

There are no personal names.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
