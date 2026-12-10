Title: records: compressed plan — all remaining Release 1 Essential work, measured (demo Sun 13 Dec; all built Wed 16, proven Thu 17)

This PR is records only. It adds three files:
* `product/design/compressed-plan.md`;
* two read-only measurement scripts in `product/design/compressed-plan-2026-12-10/`;
* this body.

It has no app code and no pipeline or gate file. Nothing is moved, renamed or deleted, and it costs US$0. The current Lead labels it after reading the diff (P-385).

## What and why
The founder typed this on 10 Dec ~05:5x IST, via Founder desk 22: finish W2–W4 in 3–4 days, with "the best plan in order, how we achieve it, what resources are required, no force-fitting".

The plan sizes the register's 234 open Essential rows (AI workers left out, P-989) against throughput measured from git:
* **Demo video Sun 13 Dec: fits.** The demo-critical work is 19 rows, 15.5 lane-days.
* **Production-ready by Mon 14 Dec: fits, if the founder holds the production sitting on Fri 11.** That part is about 95 lane-days, about 25 lanes.
* **All 234 rows by Mon 14 Dec: not supported.**
  * The work is 245 lane-days, or 291 with the measured 19% rework. That needs 59–70 lanes; the measured average is 14.7.
  * The merge queue would need about 2.8× the busiest day ever measured.
  * The LMIA and form-edit chains run 2.8–5.6 days whatever the lane count.
* **Best honest date: all built Wed 16 Dec, proven on staging Thu 17 Dec 18:00 IST.** This needs 40 builders and 13 qa lanes, plus the eight changes in §7.

Also in the plan:
* the outside clocks, each on a dated track;
* the resources and which of them bind;
* a day-by-day schedule with Works checkpoints;
* a staging-proof rule for every capability that touches an outside system. The evidence for it: the PF-4bs3b screen was missing on staging behind a local Works.

**Conflict flagged to the founder (AGENTS rule 2):** P-960 put WhatsApp Later, but the register marks CR-195 R1.52-later as essential.

## Checks
Every command in §8 re-runs with exit 0 on origin/main 61c19eec52 and register 6447a254db:
* M1 (`measure-throughput.py`, three windows);
* M2 (`measure-flow.py`);
* S1 (`size-rows.py`, which refuses an unsized row).

Neither file has a personal name.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
