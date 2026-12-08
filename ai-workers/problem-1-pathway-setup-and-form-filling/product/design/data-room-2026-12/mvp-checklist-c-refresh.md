# MVP-CHECKLIST §C refreshed (production readiness, C1–C33), 8 Dec 2026

**What this is:** the status column of `MVP-CHECKLIST.md` §C ("Ready to launch to the first real firm"), last written 14 Nov, brought up to `main` 471857333. Items, numbers and decisions are unchanged; only Status moves, each with its evidence. **Source:** qa's capability register `qa/CAPABILITIES.md` on `main` (verdict, date, run ids), the estate code `prototype/studio/deploy/`, `BACKLOG.md` rows. A capability "Works" counts only from a qa verdict (P-592). Builders do not edit the Lead's records: the Lead copies this column into `MVP-CHECKLIST.md` §C at a records pass (question in the PR). Legal points: *Unconfirmed: no counsel.*

| # | Item (short) | Status 14 Nov | **Status 8 Dec** | Evidence |
|---|---|---|---|---|
| C1 | Walls between firms, cross-firm test as gate | Decided, not built | **In progress** | R1.3 Partial: walk j_3 33/34 on main 2abbc6c5, 1 FAIL = QA-897; check_pf12_walls 111/111; R1.4 Works |
| C2 | Same walls on case-side tables | Not started | **In progress** | R1.3 clause 2 confirmed; CS-W4 part 3 (#5606, #5721) open |
| C3 | Two-step sign-in for every staff member; passkeys | In progress | **In progress** | R1.5 Partial, 4 of 5 clauses (j_5 28/28, run 47824650786); PF-4bs, PF-4br rows |
| C4 | Our staff on a separate pool; access logged and shown | Decided, not built | **Done** | R1.87 Works (1 Dec), R1.116 Works (7 Dec), R1.117 Works (6 Dec) |
| C5 | Outside penetration test | Not started | **Not started** | founder to book (P-551) |
| C6 | OWASP ASVS L2 self-check | Not started | **Not started** | no row; DD-1 covers part (headers, ZAP baseline); see `soc2-tsc-gap-list.md` CC7.1 |
| C7 | GitHub safety settings | In progress | **In progress** | not re-read this run (needs admin read); L-PIPE8 P7–P10 (P-946) |
| C8 | Vulnerable libraries fixed | Not started | **Not started** | SEC-1 not shaped; L-PIPE8's dependency audit; SBOM now exists (`sbom/`) |
| C9 | Secrets in a managed store | Not started | **Done** | R1.15 Works (6 Dec): secrets-live-check S1–S8 8/8 on staging |
| C10 | Uploads scanned, type-checked | Not started | **Done (code); live scan on staging pending** | R1.66 Works (7 Dec, j_66 16/16), R1.67 Works; GuardDuty on staging is the founder's AWS step |
| C11 | Private repository before real data | In progress | **In progress** | repository still public; switch at the gate (P-589, P-590) |
| C12 | Hosting, data, logs in Canada | Not started | **In progress** | R1.1 Partial: staging in ca-central-1 green (run 47123775939), clause 2 confirmed from PF-8e reads; production not created |
| C13 | Backups, PITR, ca-west-1 copy, drill | Not started | **Done (staging); drill on the deployed stack is DD-5** | R1.14 Works (21 Nov): restore drill 10/10, 21 s, nightly job |
| C14 | Jobs that retry, never twice | Decided, not built | **Done** | R1.9 Works |
| C15 | Speed for ~100 firms under load | Not started | **Not started** | row DD-5 LOAD-RESTORE |
| C16 | Logs, metrics, alerts that wake a person | Not started | **Done** | R1.13 Works (25 Nov, j_13) |
| C17 | Named on-call people | Not started | **Not started** | founder (P-551) |
| C18 | Incident and breach response; breach register; notices | Not started | **In progress** | product register R1.86 Works (firm notices); our own register and roles: `breach-register.md` (draft) |
| C19 | Support route; named support person | Decided, not built | **In progress** | R1.93 Works (support button, console); named person not started |
| C20 | Deploy with a way back | Not started | **In progress** | `deploy.yml` + `tools/rollback.sh`: a failed smoke test restores the noted digest (RUNBOOK-deploy steps 3–4); staging only so far |
| C21 | Outside accounts opened | Not started | **In progress** | AWS staging exists (R1.1); Stripe test mode in walks (R1.91 j_91); BoldSign, Meta, Zoom not bound on main |
| C22 | Running cost for ~100 firms; budget alarm | Not started | **In progress** | estimate in `cost-per-firm.md`; no budget alarm in `deploy/cdk/lib` (grep "budget": SLO error budget only) |
| C23 | Counsel reads retainer, trust, terms, location, licences | Not started | **Not started** | *Unconfirmed: no counsel*; licence scan ready for it (`sbom-and-licence-scan.md`) |
| C24 | Privacy policy, terms, DPA; acceptance recorded | Recording decided | **In progress** | recording: R1.100 Works (21 Nov); documents: `processor-agreement-template.md` (draft); privacy policy and terms not written. *Unconfirmed: no counsel* |
| C25 | Named privacy officer | Not started | **Not started** | founder; Quebec Law 25 names the person with the highest authority by default (`pia-draft.md`). *Unconfirmed: no counsel* |
| C26 | Data in Canada; statement of what leaves | Not started | **In progress** | `data-map.md` (what leaves, by service); the public subprocessor list is PL-5. *Unconfirmed: no counsel* |
| C27 | Consent per purpose; gate before every message | Decided, not built | **Done** | R1.28 Works, R1.49 Works, R1.36 Works (7 Dec) |
| C28 | Access request: export and register | Not started | **Done** | R1.34 Works (6 Dec), R1.85 Works (26 Nov) |
| C29 | Keep periods; leaving firm closed at 90 days; download | Decided, not built | **Done** | R1.105 Works (7 Dec), R1.22 Works (7 Dec) |
| C30 | Audit chain to S3 Object Lock daily | Decided, not built | **Done (staging)** | R1.97 Works (7 Dec): anchors every 30 min; staging archive read `qa/evidence/2026-12-07-R1.97-staging-archive-proof.md` |
| C31 | Trust ledger outside review, accountant's read | Not started | **Not started** | product side R1.58, R1.111 Works; the review itself: founder books. *Unconfirmed: no counsel* |
| C32 | College rules read: conflict, complaints, identity | Not started | **In progress** | features R1.108, R1.109, R1.110 Works; the rules' read by counsel not done. *Unconfirmed: no counsel* |
| C33 | Narrow launch scope for the first firm | Not started | **Not started** | not written |

**Tally 8 Dec (33 items):** Done 10 (C4, C9, C10, C13, C14, C16, C27, C28, C29, C30; C10, C13 and C30 with a staging-only note) · In progress 14 · Not started 9 · Decided, not built 0. (14 Nov: Done 0, In progress 3, Decided 8, Not started 22.)
