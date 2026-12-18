Title: records: requirements copy 2026-12-18 (the team's 15 Dec set) and the requirements diff page (SNAPSHOT-1218)

Brief SNAPSHOT-1218 (Lead 13; the founder's ask of 18 Dec via Desk 5: "confirm the requirements are current"). They were not: our newest copy held the team's 19 Nov files; on 16 Dec the team re-created its three requirement folders on Drive with versions dated 12–15 Dec.

**What this PR adds (records only, no app code):**
* `domain/requirements-2026-12-18/`: the name-free copy of the Mac snapshot `sources/drive-snapshot-2026-12-18-0650` (80 files from the ER V2 root, FINAL-Agent-FR, FINAL-SuperAdmin-FR, FINAL-ClientPortal-FR and both MINI-EPICS folders; "Do not use-Old Version" skipped), made by `tools/sync-requirements.sh`. Manifest with Drive id, modifiedTime, size, SHA-256 and a "since 11 Dec" column is inside. Push-guard name pattern over the copy: 0 hits. Not copied: the 13.2 MB Product Guide HTML (over the Drive connector's 10 MB limit).
* `product/evidence/requirements-diff-2026-12-18.md`: per module what changed since 19 Nov, what the READ-FIRST note and BUILD-PLAN v1.8 say about phasing and Release 1, and every change that moves a Must, a cut or a date in `design/completion-register.md`, by row id (proposals for the Lead; the register is not edited here).

**Headline (by script, client portal included):** 2,512 → 2,532 ids; 805 changed, 20 added, 0 removed. Traceability matrix (diff page §6, `evidence/requirements-2026-12-18/`): proven (capability-level) 1,148 · built, not proven 69 · partly built 4 · not built 381 · cut 856 · unmatched 74 (listed in full). The team's set has no dates ("Dates do not drive this plan"). Biggest rule changes: a case has no eligibility check or score; readiness is a state, never a percentage; red lines with one click and no reason replace most CRITICAL warnings; LMIA ad clock and cap/refusal checks removed; AI opens client documents only in Canada; Release 1 gains custom fields, Google/Microsoft staff sign-in and the developer API screen. Date mover: Google verification needs at least 10 weeks before launch, so for 28 Feb 2027 it is due by about 20 Dec 2026 (CR-735, CR-1201).

Duplicate check: searched BACKLOG.md, open PRs, `domain/` on main and `product/evidence/`; none (the last copy on main is `domain/requirements-2026-12-08/`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
