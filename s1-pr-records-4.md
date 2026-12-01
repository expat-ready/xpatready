**What and why.** Shaping lane S1 (P-872), records PR 4: R1.113, R1.114 and R1.118, plus the PF-116 amendment Lead 9 ruled on 1 Dec. Only `product/BACKLOG.md` changes: three rows after PF-121, PF-116 edited in place, and "map row N" taken out of the Source cells (trace `--check` fails it; each row names its map row in its What text). Main ed969dc37 is merged in (no conflict).

**Checks and results**
- `task-spec.py` PF-113, PF-114, PF-118 and PF-116 → exit 0 each. Every hash comes from `--cite`.
- trace `--check`, run as CI runs it → 0 fails. `check-docs.sh` → exit 0.
- The ids grep to nothing on main or in open BACKLOG diffs.

**PF-116 amendment (Lead 9):**
- The policy is the `staff.auto_logout` key of PF-115's registry (SA-12-19).
- A change needs a step-up per SA-7-10 (5:00 / 5:01 test).
- The policy model is dropped from the touch list.
- It waits on PF-115 part 1.

**PF-113 (R1.113): platform-wide maintenance mode.** 503 `MAINTENANCE_MODE` with en, fr, estimatedEnd and Retry-After on every route outside `/api/system` and `/api/health`; audited; an email to each Platform Owner; the console indicator; the firm maintenance page.
- The global guard is registered from its feature file, not `main.ts` (#3421).
- Key: `system/maintenance-mode:toggle`, Platform Owner, labelled Sample (no holder in SA-06 v3.15 or SA-07 v2.17 Appendix A).
- Relies on: SA-12-20/21/22/25, P-842.

**PF-114 (R1.114): one platform banner, EN/FR, with start and end; info or warning; dismissible; no link.**
- Publisher: the Platform Owner only (SA-07 v2.17, 2026-10-17, Appendix A, "Operational settings (email sender, banners — Owner only, as coded)"). Key `system/platform-config:manage`, a Sample name (SA-06 names no banner key).
- Relies on: SA-12-23/25, P-842.

**PF-118 (R1.118): platform analytics.** The Demo firm marker (SA-2-40), a nightly snapshot, usage events, Business and Usage tabs, an audited CSV of counts only, no money figure.
- `system/firm:edit`: Owner and Admin (SA-07 v2.17 Appendix A, the Firms row that edits a firm record).
- Active, new and cancelled firm: SA-09 v2.5 (2026-10-21) BR-1 and BR-3, with tests.
- `system/analytics:view`: Sample holders, every staff role.
- Relies on: SA-9-1/1a/4/5a/7/8/9/9a/17/21/23/24/25/26, SA-2-40, P-842.

**Sample values** (stay Sample, per Lead 9): messages at most 500 and 300 characters; the guard's cache 5 s; the Internal plan read as both prices 0 or empty.

All four rows are ready.

**Done when:** each row passes `task-spec.py` with exit 0 (done), pr-rules and trace are green, and the Lead approves. **Risk:** low (records only). **How to revert:** revert this PR. **Cost:** US$0.

Item: none (records)
Duplicate check: read origin/main ed969dc37 on 1 Dec; every open PR's file list re-read for the touch lists.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda6kgH19wDMaFyYpKXr
